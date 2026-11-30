# ==============================================================================
# Knowledge Hub — Backend Dockerfile (.NET 10)
# ==============================================================================

# Estágio 1: Build
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copiar csproj e restaurar dependências (otimização de cache de camadas)
COPY ["KnowledgeHub.Core/KnowledgeHub.Core.csproj", "KnowledgeHub.Core/"]
COPY ["KnowledgeHub.Infrastructure/KnowledgeHub.Infrastructure.csproj", "KnowledgeHub.Infrastructure/"]
COPY ["KnowledgeHub.Api/KnowledgeHub.Api.csproj", "KnowledgeHub.Api/"]

RUN dotnet restore "KnowledgeHub.Api/KnowledgeHub.Api.csproj"

# Copiar todo o código-fonte restante e compilar
COPY . .
WORKDIR "/src/KnowledgeHub.Api"
RUN dotnet publish "KnowledgeHub.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Estágio 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Instalar dependências nativas para ONNX Runtime (OpenMP / libgomp1) e curl para healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish .

# Variáveis padrão de ambiente no container
ENV DOTNET_RUNNING_IN_CONTAINER=true
ENV ASPNETCORE_URLS=http://+:5000

EXPOSE 5000

ENTRYPOINT ["dotnet", "KnowledgeHub.Api.dll"]
