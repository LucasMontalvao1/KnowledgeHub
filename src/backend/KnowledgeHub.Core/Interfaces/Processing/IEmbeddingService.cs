namespace KnowledgeHub.Core.Interfaces.Processing;

/// <summary>Gera embeddings vetoriais usando modelo ONNX local.</summary>
public interface IEmbeddingService
{
    /// <summary>
    /// Gera embeddings para uma lista de textos.
    /// Aplica o prefixo correto ("passage:" ou "query:") internamente conforme o tipo.
    /// </summary>
    Task<IReadOnlyList<float[]>> GenerateEmbeddingsAsync(IReadOnlyList<string> texts, EmbeddingType type, CancellationToken ct = default);

    /// <summary>Dimensão dos vetores gerados pelo modelo.</summary>
    int Dimensions { get; }
}

public enum EmbeddingType
{
    Passage, // Para indexação de documentos: prefixo "passage: "
    Query    // Para consultas de busca: prefixo "query: "
}
