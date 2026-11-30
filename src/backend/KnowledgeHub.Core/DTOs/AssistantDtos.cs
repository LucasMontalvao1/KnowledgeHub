namespace KnowledgeHub.Core.DTOs;

public class HybridSearchChunkResult
{
    public Guid ChunkId { get; set; }
    public Guid SourceId { get; set; }
    public string SourceType { get; set; } = string.Empty; // 'Document' | 'Procedure'
    public string SourceTitle { get; set; } = string.Empty;
    public string? SourceReference { get; set; }
    public string ChunkContent { get; set; } = string.Empty;
    public double RrfScore { get; set; }
}

public class AssistantAskRequest
{
    public string Question { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    public List<AssistantHistoryMessage> History { get; set; } = [];
}

public class AssistantHistoryMessage
{
    public string Role { get; set; } = string.Empty; // 'user' | 'assistant'
    public string Content { get; set; } = string.Empty;
}

public class AssistantSourceCitation
{
    public Guid SourceId { get; set; }
    public string SourceType { get; set; } = string.Empty; // 'Document' | 'Procedure'
    public string SourceTitle { get; set; } = string.Empty;
    public string? SourceReference { get; set; }
    public string Excerpt { get; set; } = string.Empty;
    public double Score { get; set; }
}

public class AssistantAskResponse
{
    public string Answer { get; set; } = string.Empty;
    public List<AssistantSourceCitation> Sources { get; set; } = [];
    public string ModelUsed { get; set; } = string.Empty;
}
