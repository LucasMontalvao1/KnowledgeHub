using KnowledgeHub.Core.Interfaces.Processing;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Presentation;
using System.Text;

namespace KnowledgeHub.Infrastructure.Processing;

/// <summary>
/// Extrai texto de PDF (via PdfPig), DOCX e PPTX (via DocumentFormat.OpenXml).
/// </summary>
public class TextExtractorService : ITextExtractorService
{
    public async Task<IReadOnlyList<ExtractedPage>> ExtractAsync(
        string filePath,
        string sourceType,
        CancellationToken ct = default)
    {
        return await Task.Run(() =>
        {
            return sourceType switch
            {
                "Imported_PDF"  => ExtractPdf(filePath),
                "Imported_DOCX" => ExtractDocx(filePath),
                "Imported_PPTX" => ExtractPptx(filePath),
                _ => throw new NotSupportedException($"Tipo de arquivo não suportado: {sourceType}")
            };
        }, ct);
    }

    // -------------------------------------------------------------------------
    // PDF — PdfPig: lê página por página
    // -------------------------------------------------------------------------
    private static IReadOnlyList<ExtractedPage> ExtractPdf(string filePath)
    {
        var pages = new List<ExtractedPage>();

        using var doc = PdfDocument.Open(filePath);
        foreach (Page page in doc.GetPages())
        {
            var text = page.Text?.Trim();
            if (!string.IsNullOrWhiteSpace(text))
                pages.Add(new ExtractedPage(page.Number, text));
        }

        return pages;
    }

    // -------------------------------------------------------------------------
    // DOCX — OpenXML: extrai parágrafos e os agrupa em "páginas" de ~1500 chars
    // -------------------------------------------------------------------------
    private static IReadOnlyList<ExtractedPage> ExtractDocx(string filePath)
    {
        var pages = new List<ExtractedPage>();

        using var doc = WordprocessingDocument.Open(filePath, false);
        var body = doc.MainDocumentPart?.Document.Body;
        if (body is null) return pages;

        var sb = new StringBuilder();
        int pageNum = 1;
        const int pageSize = 1500;

        foreach (var para in body.Elements<DocumentFormat.OpenXml.Wordprocessing.Paragraph>())
        {
            var text = para.InnerText?.Trim();
            if (string.IsNullOrWhiteSpace(text)) continue;

            sb.AppendLine(text);

            if (sb.Length >= pageSize)
            {
                pages.Add(new ExtractedPage(pageNum++, sb.ToString().Trim()));
                sb.Clear();
            }
        }

        if (sb.Length > 0)
            pages.Add(new ExtractedPage(pageNum, sb.ToString().Trim()));

        return pages;
    }

    // -------------------------------------------------------------------------
    // PPTX — OpenXML: extrai texto de cada slide
    // -------------------------------------------------------------------------
    private static IReadOnlyList<ExtractedPage> ExtractPptx(string filePath)
    {
        var pages = new List<ExtractedPage>();

        using var doc = PresentationDocument.Open(filePath, false);
        var pres = doc.PresentationPart;
        if (pres is null) return pages;

        int slideNum = 1;
        foreach (var slidePart in pres.SlideParts)
        {
            var sb = new StringBuilder();

            foreach (var shape in slidePart.Slide.Descendants<DocumentFormat.OpenXml.Drawing.Paragraph>())
            {
                var text = shape.InnerText?.Trim();
                if (!string.IsNullOrWhiteSpace(text))
                    sb.AppendLine(text);
            }

            var content = sb.ToString().Trim();
            if (!string.IsNullOrWhiteSpace(content))
                pages.Add(new ExtractedPage(slideNum, content));

            slideNum++;
        }

        return pages;
    }
}
