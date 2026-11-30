using Dapper;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

public class CategoryRepository : ICategoryRepository
{
    private readonly IDbConnectionFactory _connectionFactory;

    public CategoryRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<IEnumerable<Category>> GetAllAsync(string? targetType = null, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                id, 
                name, 
                target_type AS TargetType, 
                is_default AS IsDefault, 
                created_at AS CreatedAt
            FROM categories
            WHERE (@TargetType IS NULL OR target_type = @TargetType OR target_type = 'Both')
            ORDER BY is_default DESC, name ASC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QueryAsync<Category>(sql, new { TargetType = targetType });
    }

    public async Task<Category?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                id, 
                name, 
                target_type AS TargetType, 
                is_default AS IsDefault, 
                created_at AS CreatedAt
            FROM categories
            WHERE id = @Id;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return await connection.QuerySingleOrDefaultAsync<Category>(sql, new { Id = id });
    }

    public async Task<Category> CreateAsync(Category category, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO categories (id, name, target_type, is_default, created_at)
            VALUES (@Id, @Name, @TargetType, @IsDefault, @CreatedAt)
            RETURNING id;
        """;

        category.CreatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await connection.ExecuteAsync(sql, category);
        return category;
    }
}
