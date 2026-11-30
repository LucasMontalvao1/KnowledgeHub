namespace KnowledgeHub.Core.Entities;

public class Document
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string ContentMarkdown { get; set; } = string.Empty;
    public Guid? CategoryId { get; set; }
    public string? CategoryName { get; set; }
    public bool IsFavorite { get; set; }
    public string SourceType { get; set; } = "Manual"; // 'Manual', 'Imported_PDF', 'Imported_DOCX', 'Imported_PPTX'
    public string? FileHashSha256 { get; set; }
    public string? OriginalFileName { get; set; }
    public string? OriginalFilePath { get; set; }
    public long? OriginalFileSize { get; set; }
    public string ProcessingStatus { get; set; } = "Completed"; // 'Pending', 'Processing', 'Completed', 'Failed'
    public string? ProcessingError { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastAccessedAt { get; set; } = DateTime.UtcNow;

    public List<Guid> ProjectIds { get; set; } = [];
    public List<string> TagNames { get; set; } = [];
}
