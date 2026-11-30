using System.Threading.Channels;
using KnowledgeHub.Core.Interfaces.Processing;

namespace KnowledgeHub.Infrastructure.Processing;

/// <summary>
/// Canal em memória para enfileirar tarefas de importação de arquivos.
/// Registrado como Singleton — compartilhado entre o endpoint de upload e o BackgroundService.
/// </summary>
public class FileImportChannel : IFileImportChannel
{
    private readonly Channel<FileImportTask> _channel;

    public FileImportChannel()
    {
        // BoundedChannel com capacidade 100 — evita consumo excessivo de memória
        _channel = Channel.CreateBounded<FileImportTask>(new BoundedChannelOptions(100)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleWriter = false,
            SingleReader = true
        });
    }

    public bool TryEnqueue(FileImportTask task)
    {
        return _channel.Writer.TryWrite(task);
    }

    public async IAsyncEnumerable<FileImportTask> ReadAllAsync(
        [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken ct)
    {
        await foreach (var task in _channel.Reader.ReadAllAsync(ct))
            yield return task;
    }
}
