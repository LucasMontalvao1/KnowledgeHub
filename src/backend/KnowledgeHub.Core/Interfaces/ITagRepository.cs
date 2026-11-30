using KnowledgeHub.Core.Entities;

namespace KnowledgeHub.Core.Interfaces;

public interface ITagRepository
{
    Task<IEnumerable<Tag>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<Tag> GetOrCreateAsync(string name, CancellationToken cancellationToken = default);
}
