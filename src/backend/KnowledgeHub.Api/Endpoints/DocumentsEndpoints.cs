using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;
using KnowledgeHub.Infrastructure.Storage;
using Microsoft.AspNetCore.Mvc;

namespace KnowledgeHub.Api.Endpoints;

public static class DocumentsEndpoints
{
    public static void MapDocumentsEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/documents");

        group.MapGet("/", async ([FromQuery] Guid? projectId, [FromQuery] Guid? categoryId, IDocumentRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAllAsync(projectId, categoryId, ct)));

        group.MapGet("/{id:guid}", async (Guid id, IDocumentRepository repo, CancellationToken ct) =>
        {
            var document = await repo.GetByIdAsync(id, ct);
            return document is not null ? Results.Ok(document) : Results.NotFound();
        });

        group.MapPost("/", async ([FromBody] Document document, IDocumentRepository repo, IContentIndexingService indexer, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(document.Title))
                return Results.BadRequest(new { message = "O título da documentação é obrigatório." });

            var created = await repo.CreateAsync(document, ct);
            await indexer.IndexDocumentAsync(created, ct);
            return Results.Created($"/api/documents/{created.Id}", created);
        });

        group.MapPut("/{id:guid}", async (Guid id, [FromBody] Document document, IDocumentRepository repo, IContentIndexingService indexer, CancellationToken ct) =>
        {
            document.Id = id;
            var updated = await repo.UpdateAsync(document, ct);
            if (!updated) return Results.NotFound();

            await indexer.IndexDocumentAsync(document, ct);
            return Results.NoContent();
        });

        group.MapDelete("/{id:guid}", async (Guid id, IDocumentRepository repo, ILocalStorageService storage, CancellationToken ct) =>
        {
            var doc = await repo.GetByIdAsync(id, ct);
            var attachments = await repo.GetAttachmentsAsync(id, ct);
            var deleted = await repo.DeleteAsync(id, ct);

            if (!deleted) return Results.NotFound();

            if (!string.IsNullOrWhiteSpace(doc?.OriginalFilePath))
                await storage.DeleteFileAsync(doc.OriginalFilePath, ct);

            foreach (var att in attachments)
                await storage.DeleteFileAsync(att.FilePath, ct);

            return Results.NoContent();
        });

        group.MapPost("/{id:guid}/favorite", async (Guid id, IDocumentRepository repo, CancellationToken ct) =>
            Results.Ok(new { isFavorite = await repo.ToggleFavoriteAsync(id, ct) }));

        group.MapPost("/{id:guid}/retry", async (
            Guid id,
            IDocumentRepository docRepo,
            IFileImportChannel channel,
            ILocalStorageService storage,
            CancellationToken ct) =>
        {
            var doc = await docRepo.GetByIdAsync(id, ct);
            if (doc is null)
                return Results.NotFound(new { message = "Documento não encontrado." });

            if (string.IsNullOrWhiteSpace(doc.OriginalFilePath))
                return Results.BadRequest(new { message = "Este documento não possui arquivo original associado para reprocessamento." });

            doc.ProcessingStatus = "Pending";
            doc.ProcessingError = null;
            await docRepo.UpdateAsync(doc, ct);

            var fullPhysicalPath = storage.GetFullPath(doc.OriginalFilePath);
            channel.TryEnqueue(new FileImportTask(doc.Id, fullPhysicalPath, doc.SourceType));

            return Results.Ok(new { message = "Documento reenfileirado para processamento.", documentId = doc.Id });
        });

        group.MapGet("/{id:guid}/attachments", async (Guid id, IDocumentRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAttachmentsAsync(id, ct)));

        group.MapPost("/{id:guid}/attachments", async (Guid id, IFormFile file, IDocumentRepository repo, ILocalStorageService storage, CancellationToken ct) =>
        {
            if (file is null || file.Length == 0)
                return Results.BadRequest(new { message = "Nenhum arquivo enviado." });

            await using var stream = file.OpenReadStream();
            var relativePath = await storage.SaveFileAsync(stream, file.FileName, "attachments/documents", ct);

            var attachment = new DocumentAttachment
            {
                DocumentId = id,
                FileName = file.FileName,
                FilePath = relativePath,
                ContentType = file.ContentType,
                FileSize = file.Length
            };

            var created = await repo.AddAttachmentAsync(attachment, ct);
            return Results.Created($"/api/storage/files/{created.FilePath}", created);
        }).DisableAntiforgery();

        group.MapDelete("/attachments/{attachmentId:guid}", async (Guid attachmentId, IDocumentRepository repo, CancellationToken ct) =>
            await repo.DeleteAttachmentAsync(attachmentId, ct) ? Results.NoContent() : Results.NotFound());
    }
}
