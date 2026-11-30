using System.Net;

namespace KnowledgeHub.Api.Middlewares;

public class LoopbackSecurityMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<LoopbackSecurityMiddleware> _logger;

    public LoopbackSecurityMiddleware(RequestDelegate next, ILogger<LoopbackSecurityMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var inContainer = Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER") == "true";
        var remoteIp = context.Connection.RemoteIpAddress;

        // Se estiver rodando dentro do Docker, a segurança de loopback é controlada pelo docker-compose (127.0.0.1:5000),
        // enquanto as requisições passam pela bridge interna do Docker (gateway 172.x / proxy Nginx).
        // Se estiver rodando fora do container, bloqueia se não for loopback.
        if (!inContainer && remoteIp is not null && !IPAddress.IsLoopback(remoteIp))
        {
            _logger.LogWarning("Tentativa de acesso não autorizado de IP externo rejeitada: {RemoteIp}", remoteIp);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsync("Acesso restrito ao ambiente local (127.0.0.1).");
            return;
        }

        await _next(context);
    }
}
