using KnowledgeHub.Core.Interfaces.Processing;

namespace KnowledgeHub.Infrastructure.Processing;

/// <summary>
/// Helper compartilhado para dividir textos em chunks com sobreposição respeitando limites de palavras.
/// </summary>
public static class TextChunker
{
    public const int DefaultChunkSize = 1600;   // ≈ 400 tokens
    public const int DefaultChunkOverlap = 200; // ≈ 50 tokens

    public static List<SearchChunkInsert> CreateChunks(
        IReadOnlyList<ExtractedPage> pages,
        Guid sourceId,
        string sourceType)
    {
        var result = new List<SearchChunkInsert>();
        int chunkIndex = 0;

        foreach (var page in pages)
        {
            var text = page.Text.Trim();
            if (string.IsNullOrWhiteSpace(text)) continue;

            int pos = 0;
            while (pos < text.Length)
            {
                int end = Math.Min(pos + DefaultChunkSize, text.Length);

                if (end < text.Length)
                {
                    int lastSpace = text.LastIndexOf(' ', end, Math.Min(100, end - pos));
                    if (lastSpace > pos)
                        end = lastSpace;
                }

                var chunkText = text[pos..end].Trim();
                if (!string.IsNullOrWhiteSpace(chunkText))
                {
                    result.Add(new SearchChunkInsert(
                        SourceId: sourceId,
                        SourceType: sourceType,
                        ChunkIndex: chunkIndex++,
                        ChunkText: chunkText,
                        PageNumber: page.PageNumber > 0 ? page.PageNumber : null,
                        Embedding: []
                    ));
                }

                if (end >= text.Length) break;

                int nextPos = end - DefaultChunkOverlap;
                if (nextPos <= pos) nextPos = end;
                pos = nextPos;
            }
        }

        return result;
    }
}
