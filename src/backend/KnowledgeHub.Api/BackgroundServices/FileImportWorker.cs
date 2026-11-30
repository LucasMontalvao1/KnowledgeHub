using KnowledgeHub.Core.Interfaces;
using KnowledgeHub.Core.Interfaces.Processing;
using KnowledgeHub.Infrastructure.Processing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace KnowledgeHub.Api.BackgroundServices;

/// <summary>
/// Worker de background que processa a fila de importação de arquivos.
/// 
/// Fluxo:
///   1. No startup: recupera documentos interrompidos (Processing → Pending) e os reenfileira.
///   2. Loop: lê tarefas do IFileImportChannel e processa uma a uma.
///   3. Para cada tarefa:
///      a. Atualiza status Pending → Processing (atômico — ignora se outro processo já pegou)
///      b. Extrai texto do arquivo
///      c. Divide em chunks de ~400 tokens com sobreposição de 50
///      d. Gera embeddings com prefixo "passage: "
///      e. Deleta chunks anteriores (reprocessamento) e insere os novos em transação
///      f. Atualiza status → Completed
///      g. Em qualquer erro: status → Failed com mensagem amigável (sem stack trace para o usuário)
/// </summary>
public class FileImportWorker : BackgroundService
{
    private readonly IFileImportChannel _channel;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<FileImportWorker> _logger;

    public FileImportWorker(
        IFileImportChannel channel,
        IServiceScopeFactory scopeFactory,
        ILogger<FileImportWorker> logger)
    {
        _channel = channel;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    // -------------------------------------------------------------------------
    // Startup: recupera documentos interrompidos
    // -------------------------------------------------------------------------
    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("FileImportWorker iniciando — verificando documentos interrompidos...");

        try
        {
            using var scope = _scopeFactory.CreateScope();
            var chunkRepo = scope.ServiceProvider.GetRequiredService<ISearchChunkRepository>();

            // 1. Reseta Processing → Pending no banco
            await chunkRepo.ResetInterruptedDocumentsAsync(cancellationToken);

            // 2. Recarrega os IDs agora em Pending para a fila
            var pendingIds = await chunkRepo.GetPendingDocumentIdsAsync(cancellationToken);
            foreach (var docId in pendingIds)
            {
                // Busca o caminho do arquivo para reenfileirar
                var docRepo = scope.ServiceProvider.GetRequiredService<IDocumentRepository>();
                var doc = await docRepo.GetByIdAsync(docId, cancellationToken);
                if (doc?.OriginalFilePath is not null)
                {
                    _channel.TryEnqueue(new FileImportTask(docId, doc.OriginalFilePath, doc.SourceType));
                    _logger.LogInformation("Documento {Id} reenfileirado para reprocessamento.", docId);
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Erro ao recuperar documentos interrompidos no startup.");
        }

        await base.StartAsync(cancellationToken);
    }

    // -------------------------------------------------------------------------
    // Loop principal
    // -------------------------------------------------------------------------
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("FileImportWorker em execução.");

        await foreach (var task in _channel.ReadAllAsync(stoppingToken))
        {
            await ProcessTaskAsync(task, stoppingToken);
        }

        _logger.LogInformation("FileImportWorker encerrado.");
    }

    // -------------------------------------------------------------------------
    // Processamento individual de um documento
    // -------------------------------------------------------------------------
    private async Task ProcessTaskAsync(FileImportTask task, CancellationToken ct)
    {
        _logger.LogInformation("Processando documento {Id} ({SourceType})...", task.DocumentId, task.SourceType);

        using var scope = _scopeFactory.CreateScope();
        var chunkRepo    = scope.ServiceProvider.GetRequiredService<ISearchChunkRepository>();
        var extractor    = scope.ServiceProvider.GetRequiredService<ITextExtractorService>();
        var embedder     = scope.ServiceProvider.GetRequiredService<IEmbeddingService>();

        try
        {
            // 1. Atualização atômica: Pending → Processing
            //    Se retornar false, outro processo já pegou — ignorar.
            bool acquired = await chunkRepo.SetDocumentStatusAsync(
                task.DocumentId, fromStatus: "Pending", toStatus: "Processing", ct);

            if (!acquired)
            {
                _logger.LogWarning("Documento {Id} já está sendo processado. Ignorando.", task.DocumentId);
                return;
            }

            // 2. Verificar se o arquivo existe
            if (!File.Exists(task.FilePath))
                throw new FileNotFoundException($"Arquivo original não encontrado: {task.FilePath}");

            // 3. Extrair texto por página/slide
            var pages = await extractor.ExtractAsync(task.FilePath, task.SourceType, ct);
            if (pages.Count == 0)
                throw new InvalidOperationException("Nenhum conteúdo textual foi extraído do arquivo.");

            // 4. Chunking: divide o texto em chunks de ~400 tokens (≈ 1600 chars) com sobreposição de ~50 tokens
            var chunks = TextChunker.CreateChunks(pages, task.DocumentId, task.SourceType);

            // 5. Gerar embeddings (passage: prefixo)
            var texts = chunks.Select(c => c.ChunkText).ToList();
            var embeddings = await embedder.GenerateEmbeddingsAsync(texts, EmbeddingType.Passage, ct);

            // Associar embeddings aos chunks
            var chunksWithEmbeddings = chunks
                .Select((c, i) => c with { Embedding = embeddings[i] })
                .ToList();

            // 6. Remover chunks anteriores (reprocessamento) e inserir os novos em transação
            await chunkRepo.DeleteChunksBySourceAsync(task.DocumentId, task.SourceType.Contains("Procedure") ? "Procedure" : "Document", ct);
            await chunkRepo.InsertChunksAsync(chunksWithEmbeddings, ct);

            // 7. Marcar como Completed
            await chunkRepo.SetDocumentStatusAsync(
                task.DocumentId, fromStatus: "Processing", toStatus: "Completed", ct);

            _logger.LogInformation(
                "Documento {Id} processado com sucesso. {ChunkCount} chunks gerados.",
                task.DocumentId, chunks.Count);
        }
        catch (OperationCanceledException)
        {
            // Shutdown normal — não marca como falho; será recuperado no próximo startup
            _logger.LogWarning("Processamento do documento {Id} cancelado pelo shutdown.", task.DocumentId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Erro ao processar documento {Id}.", task.DocumentId);

            // Mensagem amigável para o usuário (sem stack trace)
            var friendlyError = ex switch
            {
                FileNotFoundException   => "Arquivo original não encontrado. Verifique se o arquivo ainda existe.",
                InvalidOperationException msg when msg.Message.Contains("conteúdo") => "Não foi possível extrair texto do arquivo. O arquivo pode estar corrompido ou protegido.",
                OutOfMemoryException    => "Arquivo muito grande para processamento. Tente um arquivo menor.",
                _                       => "Falha ao processar o arquivo. Consulte os logs para mais detalhes."
            };

            try
            {
                await chunkRepo.SetDocumentFailedAsync(task.DocumentId, friendlyError);
            }
            catch (Exception dbEx)
            {
                _logger.LogError(dbEx, "Erro ao registrar falha do documento {Id}.", task.DocumentId);
            }
        }
    }
}
