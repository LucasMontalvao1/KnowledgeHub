using Dapper;
using KnowledgeHub.Core.DTOs;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;
using Pgvector;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

/// <summary>
/// Repositório para operações de chunks vetorizados (search_chunks),
/// pesquisa híbrida RRF e gerenciamento de status de processamento.
/// </summary>
public class SearchChunkRepository : ISearchChunkRepository
{
    private readonly IDbConnectionFactory _dbFactory;

    public SearchChunkRepository(IDbConnectionFactory dbFactory)
    {
        _dbFactory = dbFactory;
    }

    public async Task InsertChunksAsync(IReadOnlyList<SearchChunkInsert> chunks, CancellationToken ct = default)
    {
        if (chunks.Count == 0) return;

        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        try
        {
            const string sql = """
                INSERT INTO search_chunks
                    (id, document_id, procedure_id, chunk_index, chunk_content, source_reference, embedding, created_at)
                VALUES
                    (gen_random_uuid(), @DocumentId, @ProcedureId, @ChunkIndex, @ChunkText, @SourceReference, @Embedding, NOW());
                """;

            foreach (var chunk in chunks)
            {
                var isProcedure = chunk.SourceType.Equals("Procedure", StringComparison.OrdinalIgnoreCase);
                var sourceRef = chunk.PageNumber.HasValue
                    ? (chunk.SourceType.Contains("PPTX", StringComparison.OrdinalIgnoreCase)
                        ? $"Slide {chunk.PageNumber.Value}"
                        : $"Página {chunk.PageNumber.Value}")
                    : null;

                await conn.ExecuteAsync(
                    sql,
                    new
                    {
                        DocumentId = isProcedure ? (Guid?)null : chunk.SourceId,
                        ProcedureId = isProcedure ? chunk.SourceId : (Guid?)null,
                        chunk.ChunkIndex,
                        chunk.ChunkText,
                        SourceReference = sourceRef,
                        Embedding = new Vector(chunk.Embedding)
                    },
                    transaction: tx);
            }

            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }
    }

    public async Task DeleteChunksBySourceAsync(Guid sourceId, string sourceType, CancellationToken ct = default)
    {
        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        var isProcedure = sourceType.Equals("Procedure", StringComparison.OrdinalIgnoreCase);
        var sql = isProcedure
            ? "DELETE FROM search_chunks WHERE procedure_id = @sourceId;"
            : "DELETE FROM search_chunks WHERE document_id = @sourceId;";

        await conn.ExecuteAsync(sql, new { sourceId });
    }

    public async Task<IReadOnlyList<HybridSearchChunkResult>> HybridSearchAsync(
        string query,
        float[] queryEmbedding,
        Guid? projectId = null,
        int limit = 8,
        CancellationToken ct = default)
    {
        const string sql = """
            WITH lexical_ranked AS (
                SELECT
                    sc.id,
                    ROW_NUMBER() OVER (
                        ORDER BY ts_rank_cd(sc.search_vector, websearch_to_tsquery('portuguese', @Query)) DESC
                    ) AS rank_lex
                FROM search_chunks sc
                WHERE sc.search_vector @@ websearch_to_tsquery('portuguese', @Query)
                  AND (
                        @ProjectId IS NULL
                        OR EXISTS (SELECT 1 FROM project_documents pd WHERE pd.document_id = sc.document_id AND pd.project_id = @ProjectId)
                        OR EXISTS (SELECT 1 FROM project_procedures pp WHERE pp.procedure_id = sc.procedure_id AND pp.project_id = @ProjectId)
                  )
                LIMIT 30
            ),
            vector_ranked AS (
                SELECT
                    sc.id,
                    ROW_NUMBER() OVER (
                        ORDER BY sc.embedding <=> @QueryVector ASC
                    ) AS rank_vec
                FROM search_chunks sc
                WHERE (
                        @ProjectId IS NULL
                        OR EXISTS (SELECT 1 FROM project_documents pd WHERE pd.document_id = sc.document_id AND pd.project_id = @ProjectId)
                        OR EXISTS (SELECT 1 FROM project_procedures pp WHERE pp.procedure_id = sc.procedure_id AND pp.project_id = @ProjectId)
                  )
                ORDER BY sc.embedding <=> @QueryVector ASC
                LIMIT 30
            ),
            rrf_combined AS (
                SELECT
                    COALESCE(l.id, v.id) AS chunk_id,
                    (COALESCE(1.0 / (60.0 + l.rank_lex), 0.0) + COALESCE(1.0 / (60.0 + v.rank_vec), 0.0)) AS rrf_score
                FROM lexical_ranked l
                FULL OUTER JOIN vector_ranked v ON l.id = v.id
            )
            SELECT
                sc.id AS ChunkId,
                COALESCE(sc.document_id, sc.procedure_id) AS SourceId,
                CASE WHEN sc.document_id IS NOT NULL THEN 'Document' ELSE 'Procedure' END AS SourceType,
                COALESCE(d.title, p.title, 'Sem título') AS SourceTitle,
                sc.source_reference AS SourceReference,
                sc.chunk_content AS ChunkContent,
                r.rrf_score AS RrfScore
            FROM rrf_combined r
            INNER JOIN search_chunks sc ON sc.id = r.chunk_id
            LEFT JOIN documents d ON d.id = sc.document_id
            LEFT JOIN procedures p ON p.id = sc.procedure_id
            ORDER BY r.rrf_score DESC
            LIMIT @Limit;
            """;

        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        var results = await conn.QueryAsync<HybridSearchChunkResult>(
            sql,
            new
            {
                Query = query,
                QueryVector = new Vector(queryEmbedding),
                ProjectId = projectId,
                Limit = limit
            });

        return results.ToList();
    }

    public async Task<bool> SetDocumentStatusAsync(Guid documentId, string fromStatus, string toStatus, CancellationToken ct = default)
    {
        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        var rows = await conn.ExecuteAsync(
            @"UPDATE documents
              SET processing_status = @toStatus, updated_at = NOW()
              WHERE id = @documentId AND processing_status = @fromStatus;",
            new { documentId, fromStatus, toStatus });

        return rows > 0;
    }

    public async Task SetDocumentFailedAsync(Guid documentId, string friendlyError, CancellationToken ct = default)
    {
        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        await conn.ExecuteAsync(
            @"UPDATE documents
              SET processing_status = 'Failed', processing_error = @friendlyError, updated_at = NOW()
              WHERE id = @documentId;",
            new { documentId, friendlyError });
    }

    public async Task<IReadOnlyList<Guid>> GetPendingDocumentIdsAsync(CancellationToken ct = default)
    {
        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        var ids = await conn.QueryAsync<Guid>(
            "SELECT id FROM documents WHERE processing_status = 'Pending' AND original_file_path IS NOT NULL;");
        return ids.ToList();
    }

    public async Task<IReadOnlyList<Guid>> GetInterruptedDocumentIdsAsync(CancellationToken ct = default)
    {
        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        var ids = await conn.QueryAsync<Guid>(
            "SELECT id FROM documents WHERE processing_status = 'Processing';");
        return ids.ToList();
    }

    public async Task ResetInterruptedDocumentsAsync(CancellationToken ct = default)
    {
        await using var conn = await _dbFactory.CreateConnectionAsync(ct);
        await conn.ExecuteAsync(
            @"UPDATE documents
              SET processing_status = 'Pending', updated_at = NOW()
              WHERE processing_status = 'Processing';");
    }
}
