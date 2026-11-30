using Dapper;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

public class TicketRepository : ITicketRepository
{
    private readonly IDbConnectionFactory _connectionFactory;

    public TicketRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<IEnumerable<Ticket>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                t.id,
                t.ticket_number AS TicketNumber,
                t.jira_url AS JiraUrl,
                t.notes,
                t.created_at AS CreatedAt
            FROM tickets t
            ORDER BY t.created_at DESC;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var tickets = (await connection.QueryAsync<Ticket>(sql)).ToList();

        if (tickets.Count > 0)
        {
            var ticketIds = tickets.Select(t => t.Id).ToArray();

            const string projectsSql = """
                SELECT ticket_id AS TicketId, project_id AS ProjectId
                FROM ticket_projects
                WHERE ticket_id = ANY(@TicketIds);
            """;
            var projectMappings = await connection.QueryAsync<(Guid TicketId, Guid ProjectId)>(projectsSql, new { TicketIds = ticketIds });
            var projectsDict = projectMappings.GroupBy(x => x.TicketId).ToDictionary(g => g.Key, g => g.Select(x => x.ProjectId).ToList());

            const string docsSql = """
                SELECT ticket_id AS TicketId, document_id AS DocumentId
                FROM ticket_documents
                WHERE ticket_id = ANY(@TicketIds);
            """;
            var docMappings = await connection.QueryAsync<(Guid TicketId, Guid DocumentId)>(docsSql, new { TicketIds = ticketIds });
            var docsDict = docMappings.GroupBy(x => x.TicketId).ToDictionary(g => g.Key, g => g.Select(x => x.DocumentId).ToList());

            foreach (var ticket in tickets)
            {
                if (projectsDict.TryGetValue(ticket.Id, out var pIds)) ticket.ProjectIds = pIds;
                if (docsDict.TryGetValue(ticket.Id, out var dIds)) ticket.DocumentIds = dIds;
            }
        }

        return tickets;
    }

    public async Task<Ticket?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                id,
                ticket_number AS TicketNumber,
                jira_url AS JiraUrl,
                notes,
                created_at AS CreatedAt
            FROM tickets
            WHERE id = @Id;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var ticket = await connection.QuerySingleOrDefaultAsync<Ticket>(sql, new { Id = id });

        if (ticket is null) return null;

        var projectIds = await connection.QueryAsync<Guid>("SELECT project_id FROM ticket_projects WHERE ticket_id = @Id;", new { Id = id });
        ticket.ProjectIds = projectIds.ToList();

        var docIds = await connection.QueryAsync<Guid>("SELECT document_id FROM ticket_documents WHERE ticket_id = @Id;", new { Id = id });
        ticket.DocumentIds = docIds.ToList();

        return ticket;
    }

    public async Task<Ticket?> GetByNumberAsync(string ticketNumber, CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT 
                id,
                ticket_number AS TicketNumber,
                jira_url AS JiraUrl,
                notes,
                created_at AS CreatedAt
            FROM tickets
            WHERE ticket_number ILIKE @TicketNumber;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var ticket = await connection.QuerySingleOrDefaultAsync<Ticket>(sql, new { TicketNumber = ticketNumber.Trim() });

        if (ticket is null) return null;

        var projectIds = await connection.QueryAsync<Guid>("SELECT project_id FROM ticket_projects WHERE ticket_id = @Id;", new { Id = ticket.Id });
        ticket.ProjectIds = projectIds.ToList();

        var docIds = await connection.QueryAsync<Guid>("SELECT document_id FROM ticket_documents WHERE ticket_id = @Id;", new { Id = ticket.Id });
        ticket.DocumentIds = docIds.ToList();

        return ticket;
    }

    public async Task<Ticket> CreateAsync(Ticket ticket, CancellationToken cancellationToken = default)
    {
        const string sql = """
            INSERT INTO tickets (id, ticket_number, jira_url, notes, created_at)
            VALUES (@Id, @TicketNumber, @JiraUrl, @Notes, @CreatedAt)
            RETURNING id;
        """;

        ticket.CreatedAt = DateTime.UtcNow;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);

        await connection.ExecuteAsync(sql, ticket, tx);

        if (ticket.ProjectIds.Count > 0)
        {
            const string insertProjectSql = "INSERT INTO ticket_projects (ticket_id, project_id) VALUES (@TicketId, @ProjectId);";
            var projectParams = ticket.ProjectIds.Select(pId => new { TicketId = ticket.Id, ProjectId = pId });
            await connection.ExecuteAsync(insertProjectSql, projectParams, tx);
        }

        if (ticket.DocumentIds.Count > 0)
        {
            const string insertDocSql = "INSERT INTO ticket_documents (ticket_id, document_id) VALUES (@TicketId, @DocumentId);";
            var docParams = ticket.DocumentIds.Select(dId => new { TicketId = ticket.Id, DocumentId = dId });
            await connection.ExecuteAsync(insertDocSql, docParams, tx);
        }

        await tx.CommitAsync(cancellationToken);
        return ticket;
    }

    public async Task<bool> UpdateAsync(Ticket ticket, CancellationToken cancellationToken = default)
    {
        const string sql = """
            UPDATE tickets
            SET ticket_number = @TicketNumber,
                jira_url = @JiraUrl,
                notes = @Notes
            WHERE id = @Id;
        """;

        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);

        var rows = await connection.ExecuteAsync(sql, ticket, tx);
        if (rows == 0) return false;

        await connection.ExecuteAsync("DELETE FROM ticket_projects WHERE ticket_id = @Id;", new { Id = ticket.Id }, tx);
        if (ticket.ProjectIds.Count > 0)
        {
            const string insertProjectSql = "INSERT INTO ticket_projects (ticket_id, project_id) VALUES (@TicketId, @ProjectId);";
            var projectParams = ticket.ProjectIds.Select(pId => new { TicketId = ticket.Id, ProjectId = pId });
            await connection.ExecuteAsync(insertProjectSql, projectParams, tx);
        }

        await connection.ExecuteAsync("DELETE FROM ticket_documents WHERE ticket_id = @Id;", new { Id = ticket.Id }, tx);
        if (ticket.DocumentIds.Count > 0)
        {
            const string insertDocSql = "INSERT INTO ticket_documents (ticket_id, document_id) VALUES (@TicketId, @DocumentId);";
            var docParams = ticket.DocumentIds.Select(dId => new { TicketId = ticket.Id, DocumentId = dId });
            await connection.ExecuteAsync(insertDocSql, docParams, tx);
        }

        await tx.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        const string sql = "DELETE FROM tickets WHERE id = @Id;";
        await using var connection = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await connection.ExecuteAsync(sql, new { Id = id });
        return rows > 0;
    }
}
