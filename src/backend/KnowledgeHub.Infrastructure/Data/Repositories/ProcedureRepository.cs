using Dapper;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

public class ProcedureRepository : IProcedureRepository
{
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly ITagRepository _tagRepository;

    public ProcedureRepository(IDbConnectionFactory connectionFactory, ITagRepository tagRepository)
    {
        _connectionFactory = connectionFactory;
        _tagRepository = tagRepository;
    }

    public async Task<IEnumerable<Procedure>> GetAllAsync(Guid? projectId = null, Guid? categoryId = null, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT DISTINCT
                p.id,
                p.title,
                p.description,
                p.prerequisites,
                p.steps_markdown AS StepsMarkdown,
                p.code_examples AS CodeExamples,
                p.notes,
                p.category_id AS CategoryId,
                c.name AS CategoryName,
                p.is_favorite AS IsFavorite,
                p.created_at AS CreatedAt,
                p.updated_at AS UpdatedAt,
                p.last_accessed_at AS LastAccessedAt
            FROM procedures p
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN project_procedures pp ON pp.procedure_id = p.id
            WHERE (@ProjectId IS NULL OR pp.project_id = @ProjectId)
              AND (@CategoryId IS NULL OR p.category_id = @CategoryId)
            ORDER BY p.is_favorite DESC, p.last_accessed_at DESC, p.updated_at DESC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var procedures = (await connection.QueryAsync<Procedure>(sql, new { ProjectId = projectId, CategoryId = categoryId })).ToList();

        // Carregar IDs de projetos e tags para cada procedimento
        if (procedures.Count > 0)
        {
            var procedureIds = procedures.Select(p => p.Id).ToArray();

            const string projectsSql = """
                SELECT procedure_id AS ProcedureId, project_id AS ProjectId 
                FROM project_procedures 
                WHERE procedure_id = ANY(@ProcedureIds);
            """;
            var projectMappings = await connection.QueryAsync<(Guid ProcedureId, Guid ProjectId)>(projectsSql, new { ProcedureIds = procedureIds });
            var projectsDict = projectMappings.GroupBy(x => x.ProcedureId).ToDictionary(g => g.Key, g => g.Select(x => x.ProjectId).ToList());

            const string tagsSql = """
                SELECT pt.procedure_id AS ProcedureId, t.name AS TagName 
                FROM procedure_tags pt
                INNER JOIN tags t ON t.id = pt.tag_id
                WHERE pt.procedure_id = ANY(@ProcedureIds);
            """;
            var tagMappings = await connection.QueryAsync<(Guid ProcedureId, string TagName)>(tagsSql, new { ProcedureIds = procedureIds });
            var tagsDict = tagMappings.GroupBy(x => x.ProcedureId).ToDictionary(g => g.Key, g => g.Select(x => x.TagName).ToList());

            foreach (var proc in procedures)
            {
                if (projectsDict.TryGetValue(proc.Id, out var pIds)) proc.ProjectIds = pIds;
                if (tagsDict.TryGetValue(proc.Id, out var tNames)) proc.TagNames = tNames;
            }
        }

        return procedures;
    }

    public async Task<Procedure?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                p.id,
                p.title,
                p.description,
                p.prerequisites,
                p.steps_markdown AS StepsMarkdown,
                p.code_examples AS CodeExamples,
                p.notes,
                p.category_id AS CategoryId,
                c.name AS CategoryName,
                p.is_favorite AS IsFavorite,
                p.created_at AS CreatedAt,
                p.updated_at AS UpdatedAt,
                p.last_accessed_at AS LastAccessedAt
            FROM procedures p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.id = @Id;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var procedure = await connection.QuerySingleOrDefaultAsync<Procedure>(sql, new { Id = id });

        if (procedure is null) return null;

        // Atualizar last_accessed_at
        await connection.ExecuteAsync("UPDATE procedures SET last_accessed_at = NOW() WHERE id = @Id;", new { Id = id });

        // Carregar projetos relacionados
        const string projectsSql = "SELECT project_id FROM project_procedures WHERE procedure_id = @Id;";
        var projectIds = await connection.QueryAsync<Guid>(projectsSql, new { Id = id });
        procedure.ProjectIds = projectIds.ToList();

        // Carregar tags
        const string tagsSql = """
            SELECT t.name 
            FROM procedure_tags pt
            INNER JOIN tags t ON t.id = pt.tag_id
            WHERE pt.procedure_id = @Id;
        """;
        var tagNames = await connection.QueryAsync<string>(tagsSql, new { Id = id });
        procedure.TagNames = tagNames.ToList();

        return procedure;
    }

    public async Task<Procedure> CreateAsync(Procedure procedure, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO procedures (
                id, title, description, prerequisites, steps_markdown, code_examples, notes,
                category_id, is_favorite, created_at, updated_at, last_accessed_at
            )
            VALUES (
                @Id, @Title, @Description, @Prerequisites, @StepsMarkdown, @CodeExamples, @Notes,
                @CategoryId, @IsFavorite, @CreatedAt, @UpdatedAt, @LastAccessedAt
            );
        """;

        procedure.CreatedAt = DateTime.UtcNow;
        procedure.UpdatedAt = DateTime.UtcNow;
        procedure.LastAccessedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);

        await connection.ExecuteAsync(sql, procedure, tx);

        // Inserir vínculos de projetos
        if (procedure.ProjectIds.Count > 0)
        {
            const string insertProjectSql = "INSERT INTO project_procedures (project_id, procedure_id) VALUES (@ProjectId, @ProcedureId);";
            var projectParams = procedure.ProjectIds.Select(pId => new { ProjectId = pId, ProcedureId = procedure.Id });
            await connection.ExecuteAsync(insertProjectSql, projectParams, tx);
        }

        // Inserir tags
        if (procedure.TagNames.Count > 0)
        {
            foreach (var tagName in procedure.TagNames.Where(t => !string.IsNullOrWhiteSpace(t)))
            {
                var tag = await _tagRepository.GetOrCreateAsync(tagName, cancellationToken);
                await connection.ExecuteAsync(
                    "INSERT INTO procedure_tags (procedure_id, tag_id) VALUES (@ProcedureId, @TagId) ON CONFLICT DO NOTHING;",
                    new { ProcedureId = procedure.Id, TagId = tag.Id }, tx);
            }
        }

        await tx.CommitAsync(cancellationToken);
        return procedure;
    }

    public async Task<bool> UpdateAsync(Procedure procedure, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE procedures
            SET title = @Title,
                description = @Description,
                prerequisites = @Prerequisites,
                steps_markdown = @StepsMarkdown,
                code_examples = @CodeExamples,
                notes = @Notes,
                category_id = @CategoryId,
                updated_at = @UpdatedAt
            WHERE id = @Id;
        """;

        procedure.UpdatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);

        var rows = await connection.ExecuteAsync(sql, procedure, tx);
        if (rows == 0) return false;

        // Atualizar projetos
        await connection.ExecuteAsync("DELETE FROM project_procedures WHERE procedure_id = @Id;", new { Id = procedure.Id }, tx);
        if (procedure.ProjectIds.Count > 0)
        {
            const string insertProjectSql = "INSERT INTO project_procedures (project_id, procedure_id) VALUES (@ProjectId, @ProcedureId);";
            var projectParams = procedure.ProjectIds.Select(pId => new { ProjectId = pId, ProcedureId = procedure.Id });
            await connection.ExecuteAsync(insertProjectSql, projectParams, tx);
        }

        // Atualizar tags
        await connection.ExecuteAsync("DELETE FROM procedure_tags WHERE procedure_id = @Id;", new { Id = procedure.Id }, tx);
        if (procedure.TagNames.Count > 0)
        {
            foreach (var tagName in procedure.TagNames.Where(t => !string.IsNullOrWhiteSpace(t)))
            {
                var tag = await _tagRepository.GetOrCreateAsync(tagName, cancellationToken);
                await connection.ExecuteAsync(
                    "INSERT INTO procedure_tags (procedure_id, tag_id) VALUES (@ProcedureId, @TagId) ON CONFLICT DO NOTHING;",
                    new { ProcedureId = procedure.Id, TagId = tag.Id }, tx);
            }
        }

        await tx.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = "DELETE FROM procedures WHERE id = @Id;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, new { Id = id });
        return rows > 0;
    }

    public async Task<bool> ToggleFavoriteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = "UPDATE procedures SET is_favorite = NOT is_favorite, updated_at = NOW() WHERE id = @Id RETURNING is_favorite;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var isFav = await connection.ExecuteScalarAsync<bool?>(sql, new { Id = id });
        return isFav ?? false;
    }

    public async Task<IEnumerable<ProcedureAttachment>> GetAttachmentsAsync(Guid procedureId, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                id, 
                procedure_id AS ProcedureId, 
                file_name AS FileName, 
                file_path AS FilePath, 
                content_type AS ContentType, 
                file_size AS FileSize, 
                created_at AS CreatedAt
            FROM procedure_attachments
            WHERE procedure_id = @ProcedureId
            ORDER BY created_at DESC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QueryAsync<ProcedureAttachment>(sql, new { ProcedureId = procedureId });
    }

    public async Task<ProcedureAttachment> AddAttachmentAsync(ProcedureAttachment attachment, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO procedure_attachments (id, procedure_id, file_name, file_path, content_type, file_size, created_at)
            VALUES (@Id, @ProcedureId, @FileName, @FilePath, @ContentType, @FileSize, @CreatedAt)
            RETURNING id;
        """;

        attachment.CreatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(sql, attachment);
        return attachment;
    }

    public async Task<bool> DeleteAttachmentAsync(Guid attachmentId, CancellationToken cancellationToken = default)
    {
        const string sql = "DELETE FROM procedure_attachments WHERE id = @Id;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, new { Id = attachmentId });
        return rows > 0;
    }
}
