using KnowledgeHub.Core.DTOs;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;
using KnowledgeHub.Infrastructure.Storage;
using Microsoft.AspNetCore.Mvc;
using System.Security.Cryptography;

namespace KnowledgeHub.Api.Endpoints;

public static class SearchAndFilesEndpoints
{
    public static void MapSearchAndFilesEndpoints(this WebApplication app)
    {
        app.MapGet("/api/storage/files/{**filePath}", async (string filePath, ILocalStorageService storage, CancellationToken ct) =>
        {
            try
            {
                var (stream, contentType, fileName) = await storage.GetFileAsync(filePath, ct);
                return Results.File(stream, contentType, fileName);
            }
            catch (FileNotFoundException)
            {
                return Results.NotFound(new { message = "Arquivo não encontrado." });
            }
            catch (System.Security.SecurityException)
            {
                return Results.Forbid();
            }
        });

        app.MapGet("/api/search", async (
            [FromQuery] string q,
            [FromQuery] Guid? projectId,
            [FromQuery] Guid? categoryId,
            [FromQuery] int limit,
            ISearchRepository repo,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(q))
                return Results.BadRequest(new { message = "Informe o termo de busca." });

            var maxLimit = Math.Clamp(limit <= 0 ? 20 : limit, 1, 50);
            var items = await repo.SearchAsync(q, projectId, categoryId, maxLimit, ct);

            return Results.Ok(new GlobalSearchResponse
            {
                Query = q,
                Items = items.ToList()
            });
        });

        app.MapPost("/api/files/import", async (
            HttpRequest request,
            IDocumentRepository docRepo,
            IFileImportChannel channel,
            ILocalStorageService storage,
            CancellationToken ct) =>
        {
            if (!request.HasFormContentType)
                return Results.BadRequest(new { message = "Formato de requisição inválido. Envie como multipart/form-data." });

            var form = await request.ReadFormAsync(ct);
            var file = form.Files.GetFile("file");

            if (file is null || file.Length == 0)
                return Results.BadRequest(new { message = "Nenhum arquivo enviado." });

            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            var sourceType = ext switch
            {
                ".pdf" => "Imported_PDF",
                ".docx" => "Imported_DOCX",
                ".pptx" => "Imported_PPTX",
                _ => null
            };

            if (sourceType is null)
                return Results.BadRequest(new { message = "Formato de arquivo não suportado. Apenas PDF, DOCX e PPTX são aceitos." });

            string sha256Hex;
            await using (var hashStream = file.OpenReadStream())
            {
                using var sha256 = SHA256.Create();
                var hashBytes = await sha256.ComputeHashAsync(hashStream, ct);
                sha256Hex = Convert.ToHexString(hashBytes).ToLowerInvariant();
            }

            var existing = await docRepo.GetByFileHashAsync(sha256Hex, ct);
            if (existing is not null)
            {
                return Results.Conflict(new
                {
                    message = $"Este arquivo já foi importado anteriormente como '{existing.Title}'.",
                    documentId = existing.Id,
                    title = existing.Title,
                    processingStatus = existing.ProcessingStatus
                });
            }

            await using var saveStream = file.OpenReadStream();
            var relativePath = await storage.SaveFileAsync(saveStream, file.FileName, "originals", ct);
            var fullPhysicalPath = storage.GetFullPath(relativePath);

            var title = form["title"].ToString();
            if (string.IsNullOrWhiteSpace(title))
                title = Path.GetFileNameWithoutExtension(file.FileName);

            Guid? categoryId = Guid.TryParse(form["categoryId"], out var parsedCat) ? parsedCat : null;

            var projectIds = form["projectIds"]
                .SelectMany(s => (s ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                .Select(s => Guid.TryParse(s, out var pid) ? pid : Guid.Empty)
                .Where(pid => pid != Guid.Empty)
                .Distinct()
                .ToList();

            var tags = form["tags"]
                .SelectMany(s => (s ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                .Where(t => !string.IsNullOrWhiteSpace(t))
                .Distinct()
                .ToList();

            var doc = new Document
            {
                Id = Guid.NewGuid(),
                Title = title,
                ContentMarkdown = string.Empty,
                CategoryId = categoryId,
                ProjectIds = projectIds,
                TagNames = tags,
                SourceType = sourceType,
                FileHashSha256 = sha256Hex,
                OriginalFileName = file.FileName,
                OriginalFilePath = relativePath,
                OriginalFileSize = file.Length,
                ProcessingStatus = "Pending",
                ProcessingError = null,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                LastAccessedAt = DateTime.UtcNow
            };

            var created = await docRepo.CreateAsync(doc, ct);
            channel.TryEnqueue(new FileImportTask(created.Id, fullPhysicalPath, created.SourceType));

            return Results.Accepted($"/api/documents/{created.Id}", created);
        }).DisableAntiforgery();
    }
}
