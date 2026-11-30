using Dapper;
using KnowledgeHub.Api.BackgroundServices;
using KnowledgeHub.Api.Endpoints;
using KnowledgeHub.Api.Middlewares;
using KnowledgeHub.Core.Entities;
using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;
using KnowledgeHub.Infrastructure.Data;
using KnowledgeHub.Infrastructure.Data.Repositories;
using KnowledgeHub.Infrastructure.Processing;
using KnowledgeHub.Infrastructure.Storage;
using Microsoft.AspNetCore.Mvc;
using System.Security.Cryptography;

var builder = WebApplication.CreateBuilder(args);

// Configuração local opcional (não versionada no Git)
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

// 1. Configuração do Kestrel: Escuta estritamente no loopback local ou em container
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 100 * 1024 * 1024; // 100 MB para importações de PDFs/docs

    var inContainer = Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER") == "true";
    if (inContainer)
    {
        // No container Docker, escuta em todas as interfaces internas (o docker-compose amarra a 127.0.0.1 no host)
        options.Listen(System.Net.IPAddress.Any, 5000);
    }
    else
    {
        // Fora do container, escuta estritamente no loopback local
        options.Listen(System.Net.IPAddress.Loopback, 5000);
    }
});

// 2. Injeção de Dependências
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddSingleton<IDbConnectionFactory>(_ => new DbConnectionFactory(connectionString));

var storagePath = builder.Configuration.GetValue<string>("Storage:BasePath") ?? "../../storage";
builder.Services.AddSingleton<ILocalStorageService>(_ => new LocalStorageService(storagePath));

builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
builder.Services.AddScoped<ICategoryRepository, CategoryRepository>();
builder.Services.AddScoped<ITagRepository, TagRepository>();
builder.Services.AddScoped<IDocumentRepository, DocumentRepository>();
builder.Services.AddScoped<IProcedureRepository, ProcedureRepository>();
builder.Services.AddScoped<ITicketRepository, TicketRepository>();
builder.Services.AddScoped<ISearchRepository, SearchRepository>();
builder.Services.AddScoped<ISearchChunkRepository, SearchChunkRepository>();

builder.Services.AddSingleton<IFileImportChannel, FileImportChannel>();
builder.Services.AddSingleton<ITextExtractorService, TextExtractorService>();

var modelsPath = builder.Configuration.GetValue<string>("Ai:ModelsPath") ?? Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "../../models"));
builder.Services.AddSingleton<IEmbeddingService>(sp =>
    new EmbeddingService(modelsPath, sp.GetRequiredService<ILogger<EmbeddingService>>()));

builder.Services.AddScoped<IContentIndexingService, ContentIndexingService>();
var groqOptions = builder.Configuration.GetSection("Ai:Groq").Get<GroqOptions>() ?? new GroqOptions();
builder.Services.AddSingleton(groqOptions);
builder.Services.AddHttpClient<IAssistantService, GroqAssistantService>();

builder.Services.AddHostedService<FileImportWorker>();

// 3. CORS restrito ao Frontend local Angular
const string LocalCorsPolicy = "LocalAngularPolicy";
builder.Services.AddCors(options =>
{
    options.AddPolicy(LocalCorsPolicy, policy =>
    {
        policy.WithOrigins("http://localhost:4200", "http://127.0.0.1:4200")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// 4. Middlewares de Segurança
app.UseMiddleware<LoopbackSecurityMiddleware>();
app.UseCors(LocalCorsPolicy);

// =============================================================================
// ENDPOINTS — delegados para os módulos em Endpoints/
// =============================================================================
app.MapCoreEndpoints();
app.MapDocumentsEndpoints();
app.MapProceduresEndpoints();
app.MapTicketsEndpoints();
app.MapSearchAndFilesEndpoints();

app.MapAssistantEndpoints();

app.Run();
