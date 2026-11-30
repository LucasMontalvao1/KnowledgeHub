using KnowledgeHub.Core.DTOs;
using KnowledgeHub.Core.Interfaces.Processing;
using Microsoft.Extensions.Logging;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace KnowledgeHub.Infrastructure.Processing;

public class GroqOptions
{
    public string BaseUrl { get; set; } = "https://api.groq.com/openai/v1";
    public string ModelId { get; set; } = "openai/gpt-oss-120b";
    public double Temperature { get; set; } = 0.1;
    public int MaxTokens { get; set; } = 2048;
    public string? ApiKey { get; set; }
}

/// <summary>
/// Implementação de RAG utilizando Pesquisa Híbrida local (RRF) + Groq API.
/// A chave da API é lida exclusivamente de variável de ambiente (GROQ_API_KEY ou Ai__Groq__ApiKey)
/// ou de configuração local não versionada (appsettings.Local.json).
/// </summary>
public class GroqAssistantService : IAssistantService
{
    private readonly ISearchChunkRepository _chunkRepo;
    private readonly IEmbeddingService _embeddingService;
    private readonly HttpClient _httpClient;
    private readonly GroqOptions _options;
    private readonly ILogger<GroqAssistantService> _logger;

    private const string SystemPrompt = """
        Você é o Assistente Técnico do Knowledge Hub.
        Sua função é responder perguntas técnicas utilizando EXCLUSIVAMENTE os trechos da base de conhecimento fornecidos abaixo.

        REGRAS ESTRITAS:
        1. Responda APENAS com base nos trechos de contexto fornecidos nesta conversa.
        2. NÃO utilize conhecimento externo nem invente comandos, IPs, URLs, nomes de tabelas ou procedimentos que não estejam explícitos nos trechos.
        3. Se os trechos fornecidos não tiverem informações suficientes para responder à pergunta, diga claramente: "Não encontrei informações suficientes na sua base de conhecimento para responder a essa pergunta."
        4. Sempre cite a fonte (Título do documento/procedimento e referência de página/slide, se houver) ao explicar a resposta.
        5. Responda em Português do Brasil de forma clara, objetiva e técnica.
        """;

    public GroqAssistantService(
        ISearchChunkRepository chunkRepo,
        IEmbeddingService embeddingService,
        HttpClient httpClient,
        GroqOptions options,
        ILogger<GroqAssistantService> logger)
    {
        _chunkRepo = chunkRepo;
        _embeddingService = embeddingService;
        _httpClient = httpClient;
        _options = options;
        _logger = logger;
    }

    public async Task<AssistantAskResponse> AskAsync(AssistantAskRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Question))
            throw new ArgumentException("A pergunta não pode ser vazia.", nameof(request));

        var modelId = string.IsNullOrWhiteSpace(_options.ModelId) ? "openai/gpt-oss-120b" : _options.ModelId;
        var baseUrl = (_options.BaseUrl ?? "https://api.groq.com/openai/v1").TrimEnd('/');

        // 1. Gerar embedding da pergunta com prefixo obrigatório "query: "
        var embeddings = await _embeddingService.GenerateEmbeddingsAsync([request.Question], EmbeddingType.Query, ct);
        var queryVector = embeddings[0];

        // 2. Executar Pesquisa Híbrida (RRF) localmente no PostgreSQL
        var chunks = await _chunkRepo.HybridSearchAsync(request.Question, queryVector, request.ProjectId, limit: 8, ct);

        var citations = chunks.Select(c => new AssistantSourceCitation
        {
            SourceId = c.SourceId,
            SourceType = c.SourceType,
            SourceTitle = c.SourceTitle,
            SourceReference = c.SourceReference,
            Excerpt = c.ChunkContent.Length > 240 ? c.ChunkContent[..240] + "..." : c.ChunkContent,
            Score = c.RrfScore
        }).ToList();

        if (chunks.Count == 0)
        {
            return new AssistantAskResponse
            {
                Answer = "Não encontrei nenhum trecho relacionado na sua base de conhecimento (documentações, arquivos importados ou procedimentos). Cadastre ou importe um documento sobre o assunto e tente novamente.",
                Sources = [],
                ModelUsed = modelId
            };
        }

        // 3. Ler API Key da Groq (variável de ambiente ou configuração local)
        var apiKey = Environment.GetEnvironmentVariable("GROQ_API_KEY")
                     ?? _options.ApiKey;

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            return new AssistantAskResponse
            {
                Answer = "⚠️ A chave da Groq API não está configurada. Defina a variável de ambiente `GROQ_API_KEY` (ou `Ai__Groq__ApiKey`) e reinicie o backend.\n\nAbaixo estão os trechos relevantes encontrados localmente na sua base:",
                Sources = citations,
                ModelUsed = modelId
            };
        }

        // 4. Montar contexto para o prompt RAG
        var contextBuilder = new StringBuilder();
        contextBuilder.AppendLine("TRECHOS RECUPERADOS DA BASE DE CONHECIMENTO:");
        contextBuilder.AppendLine();

        for (int i = 0; i < chunks.Count; i++)
        {
            var c = chunks[i];
            var refInfo = string.IsNullOrWhiteSpace(c.SourceReference) ? "" : $" ({c.SourceReference})";
            contextBuilder.AppendLine($"--- [Fonte {i + 1}] {c.SourceType}: {c.SourceTitle}{refInfo} ---");
            contextBuilder.AppendLine(c.ChunkContent);
            contextBuilder.AppendLine();
        }

        // 5. Montar payload compatível com OpenAI Chat Completions (Groq)
        var messages = new List<object>
        {
            new { role = "system", content = SystemPrompt },
            new { role = "system", content = contextBuilder.ToString() }
        };

        foreach (var hist in request.History.TakeLast(6))
        {
            var role = hist.Role.Equals("assistant", StringComparison.OrdinalIgnoreCase) ? "assistant" : "user";
            messages.Add(new { role, content = hist.Content });
        }

        messages.Add(new { role = "user", content = request.Question });

        var payload = new
        {
            model = modelId,
            messages,
            temperature = _options.Temperature,
            max_tokens = _options.MaxTokens
        };

        using var httpRequest = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/chat/completions");
        httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        httpRequest.Content = JsonContent.Create(payload);

        using var response = await _httpClient.SendAsync(httpRequest, ct);

        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync(ct);
            _logger.LogError("Erro na API da Groq ({StatusCode}): {Body}", response.StatusCode, errorBody);
            throw new InvalidOperationException($"A API da Groq retornou erro {(int)response.StatusCode}. Verifique a chave configurada e o identificador do modelo ({modelId}).");
        }

        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var answer = doc.RootElement
            .GetProperty("choices")[0]
            .GetProperty("message")
            .GetProperty("content")
            .GetString() ?? string.Empty;

        return new AssistantAskResponse
        {
            Answer = answer,
            Sources = citations,
            ModelUsed = modelId
        };
    }
}
