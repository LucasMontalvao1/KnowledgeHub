using KnowledgeHub.Core.Entities;

namespace KnowledgeHub.Core.Interfaces;

public interface IProcedureRepository
{
    Task<IEnumerable<Procedure>> GetAllAsync(Guid? projectId = null, Guid? categoryId = null, CancellationToken cancellationToken = default);
    Task<Procedure?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Procedure> CreateAsync(Procedure procedure, CancellationToken cancellationToken = default);
    Task<bool> UpdateAsync(Procedure procedure, CancellationToken cancellationToken = default);
    Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> ToggleFavoriteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IEnumerable<ProcedureAttachment>> GetAttachmentsAsync(Guid procedureId, CancellationToken cancellationToken = default);
    Task<ProcedureAttachment> AddAttachmentAsync(ProcedureAttachment attachment, CancellationToken cancellationToken = default);
    Task<bool> DeleteAttachmentAsync(Guid attachmentId, CancellationToken cancellationToken = default);
}
