using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces.Processing;
using Microsoft.Extensions.Logging;
using System.Text;

namespace KnowledgeHub.Infrastructure.Processing;

/// <summary>
/// Indexa documentos manuais e procedimentos na tabela unificada search_chunks
/// para que a pesquisa híbrida (RRF) e o Assistente IA encontrem todo o conhecimento.
/// </summary>
public class ContentIndexingService : IContentIndexingService
{
    private readonly ISearchChunkRepository _chunkRepo;
    private readonly IEmbeddingService _embeddingService;
    private readonly ILogger<ContentIndexingService> _logger;

    public ContentIndexingService(
        ISearchChunkRepository chunkRepo,
        IEmbeddingService embeddingService,
        ILogger<ContentIndexingService> logger)
    {
        _chunkRepo = chunkRepo;
        _embeddingService = embeddingService;
        _logger = logger;
    }

    public async Task IndexDocumentAsync(Document document, CancellationToken ct = default)
    {
        // Documentos importados são indexados pelo FileImportWorker
        if (document.SourceType != "Manual") return;

        var fullText = $"{document.Title}\n\n{document.ContentMarkdown}".Trim();
        await IndexTextAsync(document.Id, "Document", fullText, ct);
    }

    public async Task IndexProcedureAsync(Procedure procedure, CancellationToken ct = default)
    {
        var sb = new StringBuilder();
        sb.AppendLine(procedure.Title);
        if (!string.IsNullOrWhiteSpace(procedure.Description)) sb.AppendLine(procedure.Description);
        if (!string.IsNullOrWhiteSpace(procedure.Prerequisites)) sb.AppendLine($"Pré-requisitos: {procedure.Prerequisites}");
        if (!string.IsNullOrWhiteSpace(procedure.StepsMarkdown)) sb.AppendLine(procedure.StepsMarkdown);
        if (!string.IsNullOrWhiteSpace(procedure.CodeExamples)) sb.AppendLine(procedure.CodeExamples);
        if (!string.IsNullOrWhiteSpace(procedure.Notes)) sb.AppendLine($"Notas: {procedure.Notes}");

        await IndexTextAsync(procedure.Id, "Procedure", sb.ToString().Trim(), ct);
    }

    private async Task IndexTextAsync(Guid sourceId, string sourceType, string text, CancellationToken ct)
    {
        await _chunkRepo.DeleteChunksBySourceAsync(sourceId, sourceType, ct);

        if (string.IsNullOrWhiteSpace(text)) return;

        var chunks = TextChunker.CreateChunks([new ExtractedPage(0, text)], sourceId, sourceType);
        if (chunks.Count == 0) return;

        var embeddings = await _embeddingService.GenerateEmbeddingsAsync(
            chunks.Select(c => c.ChunkText).ToList(),
            EmbeddingType.Passage,
            ct);

        var chunksWithEmbeddings = chunks
            .Select((c, i) => c with { Embedding = embeddings[i] })
            .ToList();

        await _chunkRepo.InsertChunksAsync(chunksWithEmbeddings, ct);
        _logger.LogInformation("{SourceType} {SourceId} indexado com {Count} chunk(s).", sourceType, sourceId, chunks.Count);
    }
}
