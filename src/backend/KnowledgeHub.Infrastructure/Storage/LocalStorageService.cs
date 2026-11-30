using System.Security;

namespace KnowledgeHub.Infrastructure.Storage;

public interface ILocalStorageService
{
    Task<string> SaveFileAsync(Stream stream, string originalFileName, string subDirectory, CancellationToken cancellationToken = default);
    Task<(Stream stream, string contentType, string fileName)> GetFileAsync(string relativePath, CancellationToken cancellationToken = default);
    Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default);
    string GetFullPath(string relativePath);
}

public class LocalStorageService : ILocalStorageService
{
    private readonly string _baseStoragePath;

    public LocalStorageService(string baseStoragePath)
    {
        _baseStoragePath = Path.GetFullPath(baseStoragePath);
        if (!Directory.Exists(_baseStoragePath))
        {
            Directory.CreateDirectory(_baseStoragePath);
        }
    }

    public async Task<string> SaveFileAsync(Stream stream, string originalFileName, string subDirectory, CancellationToken cancellationToken = default)
    {
        var targetDir = Path.Combine(_baseStoragePath, subDirectory);
        ValidatePathWithinBase(targetDir);

        if (!Directory.Exists(targetDir))
        {
            Directory.CreateDirectory(targetDir);
        }

        var extension = Path.GetExtension(originalFileName);
        var uniqueFileName = $"{Guid.NewGuid():N}{extension}";
        var destinationFullPath = Path.Combine(targetDir, uniqueFileName);

        ValidatePathWithinBase(destinationFullPath);

        await using var fileStream = new FileStream(destinationFullPath, FileMode.Create, FileAccess.Write, FileShare.None, 4096, true);
        await stream.CopyToAsync(fileStream, cancellationToken);

        // Retorna o caminho relativo normalizado
        return Path.GetRelativePath(_baseStoragePath, destinationFullPath).Replace('\\', '/');
    }

    public Task<(Stream stream, string contentType, string fileName)> GetFileAsync(string relativePath, CancellationToken cancellationToken = default)
    {
        var fullPath = Path.GetFullPath(Path.Combine(_baseStoragePath, relativePath));
        ValidatePathWithinBase(fullPath);

        if (!File.Exists(fullPath))
        {
            throw new FileNotFoundException("Arquivo não encontrado no armazenamento local.", relativePath);
        }

        var stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read, 4096, true);
        var contentType = GetContentType(fullPath);
        var fileName = Path.GetFileName(fullPath);

        return Task.FromResult(((Stream)stream, contentType, fileName));
    }

    public Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default)
    {
        try
        {
            var fullPath = Path.GetFullPath(Path.Combine(_baseStoragePath, relativePath));
            ValidatePathWithinBase(fullPath);

            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
                return Task.FromResult(true);
            }
            return Task.FromResult(false);
        }
        catch
        {
            return Task.FromResult(false);
        }
    }

    public string GetFullPath(string relativePath)
    {
        var fullPath = Path.GetFullPath(Path.Combine(_baseStoragePath, relativePath));
        ValidatePathWithinBase(fullPath);
        return fullPath;
    }

    private void ValidatePathWithinBase(string candidatePath)
    {
        var fullPath = Path.GetFullPath(candidatePath);
        var relative = Path.GetRelativePath(_baseStoragePath, fullPath);

        // Se o caminho relativo começa com ".." ou é enraizado, é uma tentativa de Path Traversal
        if (relative.StartsWith("..", StringComparison.Ordinal) || Path.IsPathRooted(relative))
        {
            throw new SecurityException("Acesso negado: Tentativa de manipulação de caminho fora do armazenamento autorizado.");
        }
    }

    private static string GetContentType(string filePath)
    {
        var extension = Path.GetExtension(filePath).ToLowerInvariant();
        return extension switch
        {
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".gif" => "image/gif",
            ".webp" => "image/webp",
            ".pdf" => "application/pdf",
            ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".pptx" => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            ".txt" => "text/plain",
            ".json" => "application/json",
            ".sql" => "text/plain",
            _ => "application/octet-stream"
        };
    }
}
