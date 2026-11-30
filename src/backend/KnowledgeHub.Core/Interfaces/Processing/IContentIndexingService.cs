using KnowledgeHub.Core.Entities;

namespace KnowledgeHub.Core.Interfaces.Processing;

/// <summary>
/// Indexa o conteúdo textual de documentos manuais e procedimentos em search_chunks.
/// </summary>
public interface IContentIndexingService
{
    Task IndexDocumentAsync(Document document, CancellationToken ct = default);
    Task IndexProcedureAsync(Procedure procedure, CancellationToken ct = default);
}
