using KnowledgeHub.Core.DTOs;

namespace KnowledgeHub.Core.Interfaces.Processing;

/// <summary>
/// Orquestrador RAG: executa pesquisa híbrida local (RRF) e consulta a Groq API.
/// </summary>
public interface IAssistantService
{
    Task<AssistantAskResponse> AskAsync(AssistantAskRequest request, CancellationToken ct = default);
}
