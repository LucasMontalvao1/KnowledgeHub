namespace KnowledgeHub.Core.Interfaces.Processing;

/// <summary>Tarefa de importação de arquivo a ser processada em background.</summary>
public record FileImportTask(
    Guid DocumentId,
    string FilePath,
    string SourceType
);

/// <summary>Interface do canal de importação de arquivos.</summary>
public interface IFileImportChannel
{
    /// <summary>Enfileira uma tarefa de importação. Retorna false se o canal estiver cheio.</summary>
    bool TryEnqueue(FileImportTask task);

    /// <summary>Lê a próxima tarefa (bloqueante até cancelamento).</summary>
    IAsyncEnumerable<FileImportTask> ReadAllAsync(CancellationToken ct);
}
