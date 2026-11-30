namespace KnowledgeHub.Core.DTOs;

public class SearchResultItem
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty; // 'Document', 'Procedure', 'Ticket', 'Project'
    public string Title { get; set; } = string.Empty;
    public string Snippet { get; set; } = string.Empty;
    public double Score { get; set; }
    public Guid? ProjectId { get; set; }
    public string? ProjectName { get; set; }
    public string? Reference { get; set; } // 'Página 5', 'Passo 2', etc.
    public string? JiraUrl { get; set; }
}

public class GlobalSearchResponse
{
    public string Query { get; set; } = string.Empty;
    public List<SearchResultItem> Items { get; set; } = [];
}
