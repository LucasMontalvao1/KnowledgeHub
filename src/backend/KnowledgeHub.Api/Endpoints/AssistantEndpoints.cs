using KnowledgeHub.Core.DTOs;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;

namespace KnowledgeHub.Api.Endpoints;

public static class AssistantEndpoints
{
    public static void MapAssistantEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/assistant");

        group.MapGet("/status", (IConfiguration config, IWebHostEnvironment env) =>
        {
            var hasEnvKey = !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("GROQ_API_KEY"))
                         || !string.IsNullOrWhiteSpace(config["Ai:Groq:ApiKey"]);

            var modelsPath = config.GetValue<string>("Ai:ModelsPath")
                          ?? Path.GetFullPath(Path.Combine(env.ContentRootPath, "../../models"));

            var hasOnnxModel = File.Exists(Path.Combine(modelsPath, "multilingual-e5-small.onnx"))
                            && File.Exists(Path.Combine(modelsPath, "tokenizer.json"));

            return Results.Ok(new
            {
                groqConfigured = hasEnvKey,
                modelId = config["Ai:Groq:ModelId"] ?? "openai/gpt-oss-120b",
                onnxModelLoaded = hasOnnxModel
            });
        });

        group.MapPost("/ask", async (
            AssistantAskRequest request,
            IAssistantService assistantService,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.Question))
                return Results.BadRequest(new { message = "Informe uma pergunta para o assistente." });

            try
            {
                var response = await assistantService.AskAsync(request, ct);
                return Results.Ok(response);
            }
            catch (InvalidOperationException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (Exception)
            {
                return Results.Problem("Não foi possível consultar o assistente no momento. Verifique os logs locais.");
            }
        });

        // Re-indexação completa de todos os documentos e procedimentos
        group.MapPost("/reindex-all", async (
            IDocumentRepository docRepo,
            IProcedureRepository procRepo,
            IContentIndexingService indexer,
            CancellationToken ct) =>
        {
            var docs = await docRepo.GetAllAsync(cancellationToken: ct);
            var procs = await procRepo.GetAllAsync(cancellationToken: ct);

            int docCount = 0, procCount = 0;
            foreach (var doc in docs)
            {
                await indexer.IndexDocumentAsync(doc, ct);
                docCount++;
            }
            foreach (var proc in procs)
            {
                await indexer.IndexProcedureAsync(proc, ct);
                procCount++;
            }

            return Results.Ok(new
            {
                message = $"Re-indexação concluída: {docCount} documentos e {procCount} procedimentos processados.",
                documentsIndexed = docCount,
                proceduresIndexed = procCount
            });
        });
    }
}
