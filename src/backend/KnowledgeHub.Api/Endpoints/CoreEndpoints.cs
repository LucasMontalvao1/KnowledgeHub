using Dapper;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;

namespace KnowledgeHub.Api.Endpoints;

public static class CoreEndpoints
{
    public static void MapCoreEndpoints(this WebApplication app)
    {
        app.MapGet("/api/health", async (IDbConnectionFactory dbFactory) =>
        {
            try
            {
                await using var conn = await dbFactory.CreateConnectionAsync();
                var pgvectorInstalled = await conn.ExecuteScalarAsync<bool>(
                    "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector');");
                var ftsInstalled = await conn.ExecuteScalarAsync<bool>(
                    "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm');");

                return Results.Ok(new
                {
                    status = "Healthy",
                    database = "Connected",
                    pgvector = pgvectorInstalled ? "Installed" : "Missing",
                    pg_trgm = ftsInstalled ? "Installed" : "Missing",
                    timestamp = DateTime.UtcNow
                });
            }
            catch (Exception ex)
            {
                return Results.Json(new
                {
                    status = "Degraded",
                    database = "Unavailable",
                    error = ex.Message,
                    timestamp = DateTime.UtcNow
                }, statusCode: StatusCodes.Status503ServiceUnavailable);
            }
        });

        var projectsGroup = app.MapGroup("/api/projects");
        projectsGroup.MapGet("/", async (IProjectRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAllAsync(ct)));

        projectsGroup.MapGet("/{id:guid}", async (Guid id, IProjectRepository repo, CancellationToken ct) =>
        {
            var project = await repo.GetByIdAsync(id, ct);
            return project is not null ? Results.Ok(project) : Results.NotFound();
        });

        projectsGroup.MapPost("/", async ([FromBody] Project project, IProjectRepository repo, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(project.Name))
                return Results.BadRequest(new { message = "O nome do projeto é obrigatório." });

            var created = await repo.CreateAsync(project, ct);
            return Results.Created($"/api/projects/{created.Id}", created);
        });

        projectsGroup.MapPut("/{id:guid}", async (Guid id, [FromBody] Project project, IProjectRepository repo, CancellationToken ct) =>
        {
            project.Id = id;
            return await repo.UpdateAsync(project, ct) ? Results.NoContent() : Results.NotFound();
        });

        projectsGroup.MapDelete("/{id:guid}", async (Guid id, IProjectRepository repo, CancellationToken ct) =>
            await repo.DeleteAsync(id, ct) ? Results.NoContent() : Results.NotFound());

        var categoriesGroup = app.MapGroup("/api/categories");
        categoriesGroup.MapGet("/", async ([FromQuery] string? targetType, ICategoryRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAllAsync(targetType, ct)));

        categoriesGroup.MapPost("/", async ([FromBody] Category category, ICategoryRepository repo, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(category.Name))
                return Results.BadRequest(new { message = "O nome da categoria é obrigatório." });

            var created = await repo.CreateAsync(category, ct);
            return Results.Created($"/api/categories/{created.Id}", created);
        });

        app.MapGet("/api/tags", async (ITagRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAllAsync(ct)));
    }
}
