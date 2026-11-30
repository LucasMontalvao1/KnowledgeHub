namespace KnowledgeHub.Core.Interfaces.Processing;

/// <summary>Extrai texto de arquivos PDF, DOCX e PPTX.</summary>
public interface ITextExtractorService
{
    /// <summary>
    /// Extrai o texto do arquivo. Retorna uma lista de páginas/slides com seu conteúdo textual.
    /// </summary>
    Task<IReadOnlyList<ExtractedPage>> ExtractAsync(string filePath, string sourceType, CancellationToken ct = default);
}

/// <summary>Representa uma página ou slide com seu conteúdo extraído.</summary>
public record ExtractedPage(int PageNumber, string Text);
