using KnowledgeHub.Core.Entities;

namespace KnowledgeHub.Core.Interfaces;

public interface IDocumentRepository
{
    Task<IEnumerable<Document>> GetAllAsync(Guid? projectId = null, Guid? categoryId = null, CancellationToken cancellationToken = default);
    Task<Document?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Document?> GetByFileHashAsync(string hash, CancellationToken cancellationToken = default);
    Task<Document> CreateAsync(Document document, CancellationToken cancellationToken = default);
    Task<bool> UpdateAsync(Document document, CancellationToken cancellationToken = default);
    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> ToggleFavoriteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IEnumerable<DocumentAttachment>> GetAttachmentsAsync(Guid documentId, CancellationToken cancellationToken = default);
    Task<DocumentAttachment> AddAttachmentAsync(DocumentAttachment attachment, CancellationToken cancellationToken = default);
    Task<bool> DeleteAttachmentAsync(Guid attachmentId, CancellationToken cancellationToken = default);
}
