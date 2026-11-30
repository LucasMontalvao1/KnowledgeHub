using Dapper;
using KnowledgeHub.Core.DTOs;
using KnowledgeHub.Core.Interfaces;

namespace KnowledgeHub.Infrastructure.Data.Repositories;

public class SearchRepository : ISearchRepository
{
    private readonly IDbConnectionFactory _dbFactory;

    public SearchRepository(IDbConnectionFactory dbFactory)
    {
        _dbFactory = dbFactory;
    }

    public async Task<IEnumerable<SearchResultItem>> SearchAsync(
        string query,
        Guid? projectId = null,
        Guid? categoryId = null,
        int limit = 20,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(query))
            return [];

        query = query.Trim();

        await using var conn = await _dbFactory.CreateConnectionAsync();

        // -------------------------------------------------------------------------
        // Estratégia de busca: combinação de FTS (tsvector/tsquery) + ILIKE (fallback)
        // 1. Converte a query em tsquery com OR entre termos (configuração português)
        // 2. Busca em documentos, procedimentos, tickets e projetos
        // 3. Ordena por ts_rank_cd (relevância FTS) + fallback por ILIKE
        // -------------------------------------------------------------------------

        var sql = @"
WITH search_input AS (
    SELECT
        @query                                                           AS raw,
        websearch_to_tsquery('portuguese', @query)                       AS tsq,
        '%' || @query || '%'                                             AS ilike_q
),
docs AS (
    SELECT
        d.id,
        'Document'                                                      AS type,
        d.title,
        LEFT(d.content_markdown, 300)                                   AS snippet,
        COALESCE(ts_rank_cd(
            to_tsvector('portuguese', d.title || ' ' || COALESCE(d.content_markdown, '')),
            (SELECT tsq FROM search_input)
        ), 0)                                                           AS score,
        NULL::uuid                                                      AS project_id,
        NULL::text                                                      AS project_name,
        NULL::text                                                      AS reference,
        NULL::text                                                      AS jira_url
    FROM documents d
    WHERE (
            to_tsvector('portuguese', d.title || ' ' || COALESCE(d.content_markdown, ''))
            @@ (SELECT tsq FROM search_input)
        OR
            (d.title ILIKE (SELECT ilike_q FROM search_input))
        OR
            (d.content_markdown ILIKE (SELECT ilike_q FROM search_input))
      )
      AND (@categoryId IS NULL OR d.category_id = @categoryId::uuid)
      AND (@projectId IS NULL OR EXISTS (
            SELECT 1 FROM project_documents pd WHERE pd.document_id = d.id AND pd.project_id = @projectId::uuid
      ))
),
procs AS (
    SELECT
        p.id,
        'Procedure'                                                     AS type,
        p.title,
        LEFT(p.objective, 300)                                          AS snippet,
        COALESCE(ts_rank_cd(
            to_tsvector('portuguese', p.title || ' ' || COALESCE(p.objective, '') || ' ' || COALESCE(p.steps_markdown, '')),
            (SELECT tsq FROM search_input)
        ), 0)                                                           AS score,
        NULL::uuid                                                      AS project_id,
        NULL::text                                                      AS project_name,
        NULL::text                                                      AS reference,
        NULL::text                                                      AS jira_url
    FROM procedures p
    WHERE (
            to_tsvector('portuguese', p.title || ' ' || COALESCE(p.objective, '') || ' ' || COALESCE(p.steps_markdown, ''))
            @@ (SELECT tsq FROM search_input)
        OR
            (p.title ILIKE (SELECT ilike_q FROM search_input))
        OR
            (p.steps_markdown ILIKE (SELECT ilike_q FROM search_input))
      )
      AND (@projectId IS NULL OR EXISTS (
            SELECT 1 FROM project_procedures pp WHERE pp.procedure_id = p.id AND pp.project_id = @projectId::uuid
      ))
),
tickets AS (
    SELECT
        t.id,
        'Ticket'                                                        AS type,
        t.title,
        LEFT(t.description, 300)                                        AS snippet,
        COALESCE(ts_rank_cd(
            to_tsvector('portuguese', t.ticket_number || ' ' || t.title || ' ' || COALESCE(t.description, '')),
            (SELECT tsq FROM search_input)
        ), 0)                                                           AS score,
        NULL::uuid                                                      AS project_id,
        NULL::text                                                      AS project_name,
        t.ticket_number                                                 AS reference,
        t.jira_url                                                      AS jira_url
    FROM tickets t
    WHERE (
            to_tsvector('portuguese', t.ticket_number || ' ' || t.title || ' ' || COALESCE(t.description, ''))
            @@ (SELECT tsq FROM search_input)
        OR
            (t.ticket_number ILIKE (SELECT ilike_q FROM search_input))
        OR
            (t.title ILIKE (SELECT ilike_q FROM search_input))
      )
      AND (@projectId IS NULL OR EXISTS (
            SELECT 1 FROM ticket_projects tp WHERE tp.ticket_id = t.id AND tp.project_id = @projectId::uuid
      ))
),
projects AS (
    SELECT
        p.id,
        'Project'                                                       AS type,
        p.name                                                          AS title,
        LEFT(p.description, 300)                                        AS snippet,
        COALESCE(ts_rank_cd(
            to_tsvector('portuguese', p.name || ' ' || COALESCE(p.description, '')),
            (SELECT tsq FROM search_input)
        ), 0)                                                           AS score,
        p.id                                                            AS project_id,
        p.name                                                          AS project_name,
        NULL::text                                                      AS reference,
        NULL::text                                                      AS jira_url
    FROM projects p
    WHERE (
            to_tsvector('portuguese', p.name || ' ' || COALESCE(p.description, ''))
            @@ (SELECT tsq FROM search_input)
        OR
            (p.name ILIKE (SELECT ilike_q FROM search_input))
      )
      AND (@projectId IS NULL OR p.id = @projectId::uuid)
),
combined AS (
    SELECT * FROM docs
    UNION ALL
    SELECT * FROM procs
    UNION ALL
    SELECT * FROM tickets
    UNION ALL
    SELECT * FROM projects
)
SELECT
    id              AS Id,
    type            AS Type,
    title           AS Title,
    COALESCE(snippet, '')   AS Snippet,
    score           AS Score,
    project_id      AS ProjectId,
    project_name    AS ProjectName,
    reference       AS Reference,
    jira_url        AS JiraUrl
FROM combined
ORDER BY score DESC, title ASC
LIMIT @limit;
";

        var items = await conn.QueryAsync<SearchResultItem>(
            sql,
            new
            {
                query,
                projectId = projectId?.ToString(),
                categoryId = categoryId?.ToString(),
                limit
            });

        return items;
    }
}
