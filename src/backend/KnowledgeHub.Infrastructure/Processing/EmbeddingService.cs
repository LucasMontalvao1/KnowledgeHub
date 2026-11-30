using KnowledgeHub.Core.Interfaces.Processing;
using Microsoft.ML.OnnxRuntime;
using Microsoft.ML.OnnxRuntime.Tensors;
using Microsoft.ML.Tokenizers;
using Microsoft.Extensions.Logging;
using System.Collections.Concurrent;

namespace KnowledgeHub.Infrastructure.Processing;

/// <summary>
/// Serviço de embeddings usando multilingual-e5-small via ONNX Runtime.
/// 
/// Arquitetura do modelo:
/// - Entrada: input_ids, attention_mask, token_type_ids (todos int64)
/// - Saída: token_embeddings (batch, seq_len, 384) → mean pooling → L2 normalize → VECTOR(384)
/// - Prefixos obrigatórios: "query: " para consulta, "passage: " para indexação
/// 
/// O modelo ONNX deve estar em: {appRoot}/models/multilingual-e5-small.onnx
/// O tokenizer (tokenizer.json) deve estar em: {appRoot}/models/tokenizer.json
/// </summary>
public class EmbeddingService : IEmbeddingService, IDisposable
{
    private readonly InferenceSession? _session;
    private readonly BertTokenizer? _tokenizer;
    private readonly ILogger<EmbeddingService> _logger;
    private const int MaxTokens = 512;

    public int Dimensions => 384;

    public EmbeddingService(string modelDirectory, ILogger<EmbeddingService> logger)
    {
        _logger = logger;

        var modelPath = Path.Combine(modelDirectory, "multilingual-e5-small.onnx");
        var tokenizerPath = Path.Combine(modelDirectory, "tokenizer.json");

        if (!File.Exists(modelPath) || !File.Exists(tokenizerPath))
        {
            _logger.LogWarning(
                "Modelo ONNX ou tokenizer não encontrado em '{ModelDirectory}'. Embeddings gerarão vetores de fallback até o download do modelo.",
                modelDirectory);
            _session = null;
            _tokenizer = null;
            return;
        }

        var options = new SessionOptions();
        options.GraphOptimizationLevel = GraphOptimizationLevel.ORT_ENABLE_ALL;
        options.ExecutionMode = ExecutionMode.ORT_SEQUENTIAL;
        options.InterOpNumThreads = 1;
        options.IntraOpNumThreads = Math.Max(1, Environment.ProcessorCount / 2);

        _session = new InferenceSession(modelPath, options);
        _tokenizer = BertTokenizer.Create(tokenizerPath);

        _logger.LogInformation("EmbeddingService iniciado com sucesso. Modelo: {ModelPath}", modelPath);
    }

    public async Task<IReadOnlyList<float[]>> GenerateEmbeddingsAsync(
        IReadOnlyList<string> texts,
        EmbeddingType type,
        CancellationToken ct = default)
    {
        if (texts.Count == 0) return [];

        if (_session is null || _tokenizer is null)
        {
            _logger.LogWarning("Gerando embeddings de fallback (384d) para {Count} textos pois o modelo ONNX não está carregado.", texts.Count);
            var fallback = new float[texts.Count][];
            for (int i = 0; i < texts.Count; i++)
            {
                var vec = new float[Dimensions];
                // Vetor esparso normalizado baseado no hash do texto para manter determinismo
                int hash = texts[i].GetHashCode();
                vec[Math.Abs(hash) % Dimensions] = 1.0f;
                fallback[i] = vec;
            }
            return fallback;
        }

        var prefix = type == EmbeddingType.Query ? "query: " : "passage: ";

        return await Task.Run(() =>
        {
            var results = new float[texts.Count][];

            // Processa em batches de 8 para evitar pico de memória
            const int batchSize = 8;
            for (int batchStart = 0; batchStart < texts.Count; batchStart += batchSize)
            {
                ct.ThrowIfCancellationRequested();
                var batch = texts.Skip(batchStart).Take(batchSize).ToList();
                var batchEmbeddings = ProcessBatch(batch, prefix);
                for (int i = 0; i < batchEmbeddings.Count; i++)
                    results[batchStart + i] = batchEmbeddings[i];
            }

            return (IReadOnlyList<float[]>)results;
        }, ct);
    }

    private IReadOnlyList<float[]> ProcessBatch(IReadOnlyList<string> texts, string prefix)
    {
        int batchSize = texts.Count;

        // Tokenizar todos os textos do batch
        var tokenizedList = texts
            .Select(t => _tokenizer.EncodeToIds(prefix + t, addSpecialTokens: true))
            .ToList();

        // Encontrar comprimento máximo (limitado por MaxTokens)
        int seqLen = Math.Min(tokenizedList.Max(t => t.Count), MaxTokens);

        // Criar tensores de entrada: [batch, seqLen]
        long[] inputIds      = new long[batchSize * seqLen];
        long[] attentionMask = new long[batchSize * seqLen];
        long[] tokenTypeIds  = new long[batchSize * seqLen];

        for (int i = 0; i < batchSize; i++)
        {
            var tokens = tokenizedList[i];
            int len = Math.Min(tokens.Count, seqLen);
            for (int j = 0; j < len; j++)
            {
                int idx = i * seqLen + j;
                inputIds[idx]      = tokens[j];
                attentionMask[idx] = 1;
                // tokenTypeIds ficam 0 (padrão para sentence-transformers)
            }
        }

        int[] shape = [batchSize, seqLen];

        var inputs = new List<NamedOnnxValue>
        {
            NamedOnnxValue.CreateFromTensor("input_ids",      new DenseTensor<long>(inputIds,      shape)),
            NamedOnnxValue.CreateFromTensor("attention_mask", new DenseTensor<long>(attentionMask, shape)),
            NamedOnnxValue.CreateFromTensor("token_type_ids", new DenseTensor<long>(tokenTypeIds,  shape))
        };

        using var outputs = _session.Run(inputs);

        // Primeira saída: token_embeddings [batch, seqLen, 384]
        var tokenEmbeddings = outputs[0].AsEnumerable<float>().ToArray();
        int hiddenSize = Dimensions;

        var result = new float[batchSize][];

        for (int i = 0; i < batchSize; i++)
        {
            // Mean Pooling: média dos embeddings dos tokens não-padding
            float[] pooled = new float[hiddenSize];
            int tokenCount = 0;

            for (int j = 0; j < seqLen; j++)
            {
                long maskVal = attentionMask[i * seqLen + j];
                if (maskVal == 0) continue;
                tokenCount++;

                for (int k = 0; k < hiddenSize; k++)
                {
                    pooled[k] += tokenEmbeddings[i * seqLen * hiddenSize + j * hiddenSize + k];
                }
            }

            if (tokenCount > 0)
                for (int k = 0; k < hiddenSize; k++)
                    pooled[k] /= tokenCount;

            // Normalização L2
            float norm = MathF.Sqrt(pooled.Sum(x => x * x));
            if (norm > 1e-8f)
                for (int k = 0; k < hiddenSize; k++)
                    pooled[k] /= norm;

            result[i] = pooled;
        }

        return result;
    }

    public void Dispose()
    {
        _session?.Dispose();
        GC.SuppressFinalize(this);
    }
}
