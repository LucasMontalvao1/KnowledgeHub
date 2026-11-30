using Dapper;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

public class DocumentRepository : IDocumentRepository
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly ITagRepository _tagRepository;

    public DocumentRepository(IDbConnectionFactory connectionFactory, ITagRepository tagRepository)
    {
        _connectionFactory = connectionFactory;
        _tagRepository = tagRepository;
    }

    public async Task<IEnumerable<Document>> GetAllAsync(Guid? projectId = null, Guid? categoryId = null, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT DISTINCT
                d.id,
                d.title,
                d.content_markdown AS ContentMarkdown,
                d.category_id AS CategoryId,
                c.name AS CategoryName,
                d.is_favorite AS IsFavorite,
                d.source_type AS SourceType,
                d.file_hash_sha256 AS FileHashSha256,
                d.original_file_name AS OriginalFileName,
                d.original_file_path AS OriginalFilePath,
                d.original_file_size AS OriginalFileSize,
                d.processing_status AS ProcessingStatus,
                d.processing_error AS ProcessingError,
                d.created_at AS CreatedAt,
                d.updated_at AS UpdatedAt,
                d.last_accessed_at AS LastAccessedAt
            FROM documents d
            LEFT JOIN categories c ON c.id = d.category_id
            LEFT JOIN project_documents pd ON pd.document_id = d.id
            WHERE (@ProjectId IS NULL OR pd.project_id = @ProjectId)
              AND (@CategoryId IS NULL OR d.category_id = @CategoryId)
            ORDER BY d.is_favorite DESC, d.last_accessed_at DESC, d.updated_at DESC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var documents = (await connection.QueryAsync<Document>(sql, new { ProjectId = projectId, CategoryId = categoryId })).ToList();

        if (documents.Count > 0)
        {
            var documentIds = documents.Select(d => d.Id).ToArray();

            const string projectsSql = """
                SELECT document_id AS DocumentId, project_id AS ProjectId
                FROM project_documents
                WHERE document_id = ANY(@DocumentIds);
            """;
            var projectMappings = await connection.QueryAsync<(Guid DocumentId, Guid ProjectId)>(projectsSql, new { DocumentIds = documentIds });
            var projectsDict = projectMappings.GroupBy(x => x.DocumentId).ToDictionary(g => g.Key, g => g.Select(x => x.ProjectId).ToList());

            const string tagsSql = """
                SELECT dt.document_id AS DocumentId, t.name AS TagName
                FROM document_tags dt
                INNER JOIN tags t ON t.id = dt.tag_id
                WHERE dt.document_id = ANY(@DocumentIds);
            """;
            var tagMappings = await connection.QueryAsync<(Guid DocumentId, string TagName)>(tagsSql, new { DocumentIds = documentIds });
            var tagsDict = tagMappings.GroupBy(x => x.DocumentId).ToDictionary(g => g.Key, g => g.Select(x => x.TagName).ToList());

            foreach (var doc in documents)
            {
                if (projectsDict.TryGetValue(doc.Id, out var pIds)) doc.ProjectIds = pIds;
                if (tagsDict.TryGetValue(doc.Id, out var tNames)) doc.TagNames = tNames;
            }
        }

        return documents;
    }

    public async Task<Document?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                d.id,
                d.title,
                d.content_markdown AS ContentMarkdown,
                d.category_id AS CategoryId,
                c.name AS CategoryName,
                d.is_favorite AS IsFavorite,
                d.source_type AS SourceType,
                d.file_hash_sha256 AS FileHashSha256,
                d.original_file_name AS OriginalFileName,
                d.original_file_path AS OriginalFilePath,
                d.original_file_size AS OriginalFileSize,
                d.processing_status AS ProcessingStatus,
                d.processing_error AS ProcessingError,
                d.created_at AS CreatedAt,
                d.updated_at AS UpdatedAt,
                d.last_accessed_at AS LastAccessedAt
            FROM documents d
            LEFT JOIN categories c ON c.id = d.category_id
            WHERE d.id = @Id;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var document = await connection.QuerySingleOrDefaultAsync<Document>(sql, new { Id = id });

        if (document is null) return null;

        // Atualizar last_accessed_at
        await connection.ExecuteAsync("UPDATE documents SET last_accessed_at = NOW() WHERE id = @Id;", new { Id = id });

        // Projetos associados
        const string projectsSql = "SELECT project_id FROM project_documents WHERE document_id = @Id;";
        var projectIds = await connection.QueryAsync<Guid>(projectsSql, new { Id = id });
        document.ProjectIds = projectIds.ToList();

        // Tags associadas
        const string tagsSql = """
            SELECT t.name 
            FROM document_tags dt
            INNER JOIN tags t ON t.id = dt.tag_id
            WHERE dt.document_id = @Id;
        """;
        var tagNames = await connection.QueryAsync<string>(tagsSql, new { Id = id });
        document.TagNames = tagNames.ToList();

        return document;
    }

    public async Task<Document?> GetByFileHashAsync(string hash, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT id, title, processing_status AS ProcessingStatus
            FROM documents
            WHERE file_hash_sha256 = @Hash
            LIMIT 1;
        """;
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QuerySingleOrDefaultAsync<Document>(sql, new { Hash = hash });
    }

    public async Task<Document> CreateAsync(Document document, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO documents (
                id, title, content_markdown, category_id, is_favorite, source_type,
                file_hash_sha256, original_file_name, original_file_path, original_file_size,
                processing_status, processing_error, created_at, updated_at, last_accessed_at
            )
            VALUES (
                @Id, @Title, @ContentMarkdown, @CategoryId, @IsFavorite, @SourceType,
                @FileHashSha256, @OriginalFileName, @OriginalFilePath, @OriginalFileSize,
                @ProcessingStatus, @ProcessingError, @CreatedAt, @UpdatedAt, @LastAccessedAt
            );
        """;

        document.CreatedAt = DateTime.UtcNow;
        document.UpdatedAt = DateTime.UtcNow;
        document.LastAccessedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);

        await connection.ExecuteAsync(sql, document, tx);

        if (document.ProjectIds.Count > 0)
        {
            const string insertProjectSql = "INSERT INTO project_documents (project_id, document_id) VALUES (@ProjectId, @DocumentId);";
            var projectParams = document.ProjectIds.Select(pId => new { ProjectId = pId, DocumentId = document.Id });
            await connection.ExecuteAsync(insertProjectSql, projectParams, tx);
        }

        if (document.TagNames.Count > 0)
        {
            foreach (var tagName in document.TagNames.Where(t => !string.IsNullOrWhiteSpace(t)))
            {
                var tag = await _tagRepository.GetOrCreateAsync(tagName, cancellationToken);
                await connection.ExecuteAsync(
                    "INSERT INTO document_tags (document_id, tag_id) VALUES (@DocumentId, @TagId) ON CONFLICT DO NOTHING;",
                    new { DocumentId = document.Id, TagId = tag.Id }, tx);
            }
        }

        await tx.CommitAsync(cancellationToken);
        return document;
    }

    public async Task<bool> UpdateAsync(Document document, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE documents
            SET title = @Title,
                content_markdown = @ContentMarkdown,
                category_id = @CategoryId,
                updated_at = @UpdatedAt
            WHERE id = @Id;
        """;

        document.UpdatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);

        var rows = await connection.ExecuteAsync(sql, document, tx);
        if (rows == 0) return false;

        // Atualizar projetos
        await connection.ExecuteAsync("DELETE FROM project_documents WHERE document_id = @Id;", new { Id = document.Id }, tx);
        if (document.ProjectIds.Count > 0)
        {
            const string insertProjectSql = "INSERT INTO project_documents (project_id, document_id) VALUES (@ProjectId, @DocumentId);";
            var projectParams = document.ProjectIds.Select(pId => new { ProjectId = pId, DocumentId = document.Id });
            await connection.ExecuteAsync(insertProjectSql, projectParams, tx);
        }

        // Atualizar tags
        await connection.ExecuteAsync("DELETE FROM document_tags WHERE document_id = @Id;", new { Id = document.Id }, tx);
        if (document.TagNames.Count > 0)
        {
            foreach (var tagName in document.TagNames.Where(t => !string.IsNullOrWhiteSpace(t)))
            {
                var tag = await _tagRepository.GetOrCreateAsync(tagName, cancellationToken);
                await connection.ExecuteAsync(
                    "INSERT INTO document_tags (document_id, tag_id) VALUES (@DocumentId, @TagId) ON CONFLICT DO NOTHING;",
                    new { DocumentId = document.Id, TagId = tag.Id }, tx);
            }
        }

        await tx.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = "DELETE FROM documents WHERE id = @Id;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, new { Id = id });
        return rows > 0;
    }

    public async Task<bool> ToggleFavoriteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = "UPDATE documents SET is_favorite = NOT is_favorite, updated_at = NOW() WHERE id = @Id RETURNING is_favorite;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var isFav = await connection.ExecuteScalarAsync<bool?>(sql, new { Id = id });
        return isFav ?? false;
    }

    public async Task<IEnumerable<DocumentAttachment>> GetAttachmentsAsync(Guid documentId, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                id, 
                document_id AS DocumentId, 
                file_name AS FileName, 
                file_path AS FilePath, 
                content_type AS ContentType, 
                file_size AS FileSize, 
                created_at AS CreatedAt
            FROM document_attachments
            WHERE document_id = @DocumentId
            ORDER BY created_at DESC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QueryAsync<DocumentAttachment>(sql, new { DocumentId = documentId });
    }

    public async Task<DocumentAttachment> AddAttachmentAsync(DocumentAttachment attachment, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO document_attachments (id, document_id, file_name, file_path, content_type, file_size, created_at)
            VALUES (@Id, @DocumentId, @FileName, @FilePath, @ContentType, @FileSize, @CreatedAt)
            RETURNING id;
        """;

        attachment.CreatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(sql, attachment);
        return attachment;
    }

    public async Task<bool> DeleteAttachmentAsync(Guid attachmentId, CancellationToken cancellationToken = default)
    {
        const string sql = "DELETE FROM document_attachments WHERE id = @Id;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, new { Id = attachmentId });
        return rows > 0;
    }
}
