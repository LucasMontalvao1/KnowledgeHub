using KnowledgeHub.Core.DTOs;

namespace KnowledgeHub.Core.Interfaces.Processing;

/// <summary>
/// Repositório de chunks vetorizados para pesquisa semântica e híbrida (RRF).
/// </summary>
public interface ISearchChunkRepository
{
    /// <summary>Insere todos os chunks de um documento ou procedimento em uma única transação.</summary>
    Task InsertChunksAsync(IReadOnlyList<SearchChunkInsert> chunks, CancellationToken ct = default);

    /// <summary>Remove todos os chunks associados a um documento ou procedimento.</summary>
    Task DeleteChunksBySourceAsync(Guid sourceId, string sourceType, CancellationToken ct = default);

    /// <summary>Executa pesquisa híbrida combinando busca lexical (FTS) e vetorial (cosine) via RRF.</summary>
    Task<IReadOnlyList<HybridSearchChunkResult>> HybridSearchAsync(
        string query,
        float[] queryEmbedding,
        Guid? projectId = null,
        int limit = 8,
        CancellationToken ct = default);

    /// <summary>Atualiza o status de processamento de um documento de forma atômica.</summary>
    Task<bool> SetDocumentStatusAsync(Guid documentId, string fromStatus, string toStatus, CancellationToken ct = default);

    /// <summary>Atualiza o status para 'Failed' registrando a mensagem de erro.</summary>
    Task SetDocumentFailedAsync(Guid documentId, string friendlyError, CancellationToken ct = default);

    /// <summary>Retorna IDs de documentos em status 'Pending' para processamento.</summary>
    Task<IReadOnlyList<Guid>> GetPendingDocumentIdsAsync(CancellationToken ct = default);

    /// <summary>Retorna IDs de documentos em status 'Processing' (interrompidos no shutdown anterior).</summary>
    Task<IReadOnlyList<Guid>> GetInterruptedDocumentIdsAsync(CancellationToken ct = default);

    /// <summary>Atualiza documentos interrompidos de 'Processing' de volta para 'Pending'.</summary>
    Task ResetInterruptedDocumentsAsync(CancellationToken ct = default);
}

public record SearchChunkInsert(
    Guid SourceId,
    string SourceType,  // 'Document' | 'Procedure'
    int ChunkIndex,
    string ChunkText,
    int? PageNumber,
    float[] Embedding
);
