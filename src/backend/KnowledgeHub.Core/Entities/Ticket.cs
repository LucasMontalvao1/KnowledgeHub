namespace KnowledgeHub.Core.Entities;

public class Ticket
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string TicketNumber { get; set; } = string.Empty;
    public string? JiraUrl { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<Guid> ProjectIds { get; set; } = [];
    public List<Guid> DocumentIds { get; set; } = [];
}
