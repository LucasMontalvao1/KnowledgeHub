using Dapper;
using Npgsql;
using Pgvector.Dapper;

namespace KnowledgeHub.Infrastructure.Data;

public interface IDbConnectionFactory
{
    Task<NpgsqlConnection> CreateConnectionAsync(CancellationToken cancellationToken = default);
    NpgsqlDataSource DataSource { get; }
}

public class DbConnectionFactory : IDbConnectionFactory, IDisposable, IAsyncDisposable
{
    private readonly NpgsqlDataSource _dataSource;

    public DbConnectionFactory(string? connectionString = null)
    {
        var connStr = connectionString 
            ?? "Host=127.0.0.1;Port=5432;Database=knowledgehub;Username=postgres;Password=postgrespassword";

        var dataSourceBuilder = new NpgsqlDataSourceBuilder(connStr);
        dataSourceBuilder.UseVector();

        _dataSource = dataSourceBuilder.Build();

        // Registra o manipulador de tipos do pgvector no Dapper
        SqlMapper.AddTypeHandler(new VectorTypeHandler());
    }

    public NpgsqlDataSource DataSource => _dataSource;

    public async Task<NpgsqlConnection> CreateConnectionAsync(CancellationToken cancellationToken = default)
    {
        return await _dataSource.OpenConnectionAsync(cancellationToken);
    }

    public void Dispose()
    {
        _dataSource.Dispose();
    }

    public async ValueTask DisposeAsync()
    {
        await _dataSource.DisposeAsync();
    }
}
