using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;
using KnowledgeHub.Infrastructure.Storage;
using Microsoft.AspNetCore.Mvc;

namespace KnowledgeHub.Api.Endpoints;

public static class ProceduresEndpoints
{
    public static void MapProceduresEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/procedures");

        group.MapGet("/", async ([FromQuery] Guid? projectId, [FromQuery] Guid? categoryId, IProcedureRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAllAsync(projectId, categoryId, ct)));

        group.MapGet("/{id:guid}", async (Guid id, IProcedureRepository repo, CancellationToken ct) =>
        {
            var procedure = await repo.GetByIdAsync(id, ct);
            return procedure is not null ? Results.Ok(procedure) : Results.NotFound();
        });

        group.MapPost("/", async ([FromBody] Procedure procedure, IProcedureRepository repo, IContentIndexingService indexer, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(procedure.Title))
                return Results.BadRequest(new { message = "O título do procedimento é obrigatório." });

            var created = await repo.CreateAsync(procedure, ct);
            await indexer.IndexProcedureAsync(created, ct);
            return Results.Created($"/api/procedures/{created.Id}", created);
        });

        group.MapPut("/{id:guid}", async (Guid id, [FromBody] Procedure procedure, IProcedureRepository repo, IContentIndexingService indexer, CancellationToken ct) =>
        {
            procedure.Id = id;
            var updated = await repo.UpdateAsync(procedure, ct);
            if (!updated) return Results.NotFound();

            await indexer.IndexProcedureAsync(procedure, ct);
            return Results.NoContent();
        });

        group.MapDelete("/{id:guid}", async (Guid id, IProcedureRepository repo, ILocalStorageService storage, CancellationToken ct) =>
        {
            var attachments = await repo.GetAttachmentsAsync(id, ct);
            var deleted = await repo.DeleteAsync(id, ct);

            if (!deleted) return Results.NotFound();

            foreach (var att in attachments)
                await storage.DeleteFileAsync(att.FilePath, ct);

            return Results.NoContent();
        });

        group.MapPost("/{id:guid}/favorite", async (Guid id, IProcedureRepository repo, CancellationToken ct) =>
            Results.Ok(new { isFavorite = await repo.ToggleFavoriteAsync(id, ct) }));

        group.MapGet("/{id:guid}/attachments", async (Guid id, IProcedureRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAttachmentsAsync(id, ct)));

        group.MapPost("/{id:guid}/attachments", async (Guid id, IFormFile file, IProcedureRepository repo, ILocalStorageService storage, CancellationToken ct) =>
        {
            if (file is null || file.Length == 0)
                return Results.BadRequest(new { message = "Nenhum arquivo enviado." });

            await using var stream = file.OpenReadStream();
            var relativePath = await storage.SaveFileAsync(stream, file.FileName, "attachments/procedures", ct);

            var attachment = new ProcedureAttachment
            {
                ProcedureId = id,
                FileName = file.FileName,
                FilePath = relativePath,
                ContentType = file.ContentType,
                FileSize = file.Length
            };

            var created = await repo.AddAttachmentAsync(attachment, ct);
            return Results.Created($"/api/storage/files/{created.FilePath}", created);
        }).DisableAntiforgery();

        group.MapDelete("/attachments/{attachmentId:guid}", async (Guid attachmentId, IProcedureRepository repo, CancellationToken ct) =>
            await repo.DeleteAttachmentAsync(attachmentId, ct) ? Results.NoContent() : Results.NotFound());
    }
}
