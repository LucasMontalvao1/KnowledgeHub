using Dapper;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

public class ProjectRepository : IProjectRepository
{
    private readonly IDbConnectionFactory _connectionFactory;

    public ProjectRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<IEnumerable<Project>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                p.id, 
                p.name, 
                p.description, 
                p.color_hex AS ColorHex, 
                p.created_at AS CreatedAt, 
                p.updated_at AS UpdatedAt,
                COUNT(DISTINCT pd.document_id) AS DocumentsCount,
                COUNT(DISTINCT pp.procedure_id) AS ProceduresCount
            FROM projects p
            LEFT JOIN project_documents pd ON pd.project_id = p.id
            LEFT JOIN project_procedures pp ON pp.project_id = p.id
            GROUP BY p.id
            ORDER BY p.name ASC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QueryAsync<Project>(sql);
    }

    public async Task<Project?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                p.id, 
                p.name, 
                p.description, 
                p.color_hex AS ColorHex, 
                p.created_at AS CreatedAt, 
                p.updated_at AS UpdatedAt,
                COUNT(DISTINCT pd.document_id) AS DocumentsCount,
                COUNT(DISTINCT pp.procedure_id) AS ProceduresCount
            FROM projects p
            LEFT JOIN project_documents pd ON pd.project_id = p.id
            LEFT JOIN project_procedures pp ON pp.project_id = p.id
            WHERE p.id = @Id
            GROUP BY p.id;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QuerySingleOrDefaultAsync<Project>(sql, new { Id = id });
    }

    public async Task<Project> CreateAsync(Project project, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO projects (id, name, description, color_hex, created_at, updated_at)
            VALUES (@Id, @Name, @Description, @ColorHex, @CreatedAt, @UpdatedAt)
            RETURNING id;
        """;

        project.CreatedAt = DateTime.UtcNow;
        project.UpdatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(sql, project);
        return project;
    }

    public async Task<bool> UpdateAsync(Project project, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE projects
            SET name = @Name,
                description = @Description,
                color_hex = @ColorHex,
                updated_at = @UpdatedAt
            WHERE id = @Id;
        """;

        project.UpdatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, project);
        return rows > 0;
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = "DELETE FROM projects WHERE id = @Id;";

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, new { Id = id });
        return rows > 0;
    }
}
