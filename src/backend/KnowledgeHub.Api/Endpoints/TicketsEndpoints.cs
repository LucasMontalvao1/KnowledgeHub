using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace KnowledgeHub.Api.Endpoints;

public static class TicketsEndpoints
{
    public static void MapTicketsEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/tickets");

        group.MapGet("/", async (ITicketRepository repo, CancellationToken ct) =>
            Results.Ok(await repo.GetAllAsync(ct)));

        group.MapGet("/{id:guid}", async (Guid id, ITicketRepository repo, CancellationToken ct) =>
        {
            var ticket = await repo.GetByIdAsync(id, ct);
            return ticket is not null ? Results.Ok(ticket) : Results.NotFound();
        });

        group.MapGet("/by-number/{ticketNumber}", async (string ticketNumber, ITicketRepository repo, CancellationToken ct) =>
        {
            var ticket = await repo.GetByNumberAsync(ticketNumber, ct);
            return ticket is not null ? Results.Ok(ticket) : Results.NotFound();
        });

        group.MapPost("/", async ([FromBody] Ticket ticket, ITicketRepository repo, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(ticket.TicketNumber))
                return Results.BadRequest(new { message = "O número do chamado (ticket) é obrigatório." });

            var created = await repo.CreateAsync(ticket, ct);
            return Results.Created($"/api/tickets/{created.Id}", created);
        });

        group.MapPut("/{id:guid}", async (Guid id, [FromBody] Ticket ticket, ITicketRepository repo, CancellationToken ct) =>
        {
            ticket.Id = id;
            return await repo.UpdateAsync(ticket, ct) ? Results.NoContent() : Results.NotFound();
        });

        group.MapDelete("/{id:guid}", async (Guid id, ITicketRepository repo, CancellationToken ct) =>
            await repo.DeleteAsync(id, ct) ? Results.NoContent() : Results.NotFound());
    }
}
