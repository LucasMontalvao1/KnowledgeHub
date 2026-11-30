using KnowledgeHub.Core.DTOs;

namespace KnowledgeHub.Core.Interfaces;

public interface ISearchRepository
{
    Task<IEnumerable<SearchResultItem>> SearchAsync(string query, Guid? projectId = null, Guid? categoryId = null, int limit = 20, CancellationToken cancellationToken = default);
}
