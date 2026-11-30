namespace KnowledgeHub.Core.Entities;

public class Procedure
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Prerequisites { get; set; }
    public string StepsMarkdown { get; set; } = string.Empty;
    public string? CodeExamples { get; set; }
    public string? Notes { get; set; }
    public Guid? CategoryId { get; set; }
    public string? CategoryName { get; set; }
    public bool IsFavorite { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastAccessedAt { get; set; } = DateTime.UtcNow;

    public List<Guid> ProjectIds { get; set; } = [];
    public List<string> TagNames { get; set; } = [];
}
