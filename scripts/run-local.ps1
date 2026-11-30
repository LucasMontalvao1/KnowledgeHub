<#
.SYNOPSIS
    Script de inicialização unificado do Knowledge Hub.
.DESCRIPTION
    1. Inicia o container PostgreSQL com pgvector via Docker Compose (se não estiver rodando).
    2. Compila e inicia o backend ASP.NET Core em http://127.0.0.1:5000.
    3. Inicia o frontend Angular em http://localhost:4200.
#>

$ErrorActionPreference = "Stop"
$WorkspaceRoot = Split-Path -Parent $PSScriptRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "               KNOWLEDGE HUB - START LOCAL                " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Verificar Docker e subir o PostgreSQL com pgvector
Write-Host "[1/3] Verificando banco de dados PostgreSQL (Docker)..." -ForegroundColor Yellow
Push-Location $WorkspaceRoot
try {
    $postgresRunning = docker ps --filter "name=knowledgehub-postgres" --filter "status=running" -q
    if (-not $postgresRunning) {
        Write-Host "Iniciando container PostgreSQL com pgvector..." -ForegroundColor Gray
        docker compose up -d postgres
        Write-Host "Aguardando inicialização do PostgreSQL..." -ForegroundColor Gray
        Start-Sleep -Seconds 3
    } else {
        Write-Host "PostgreSQL já está em execução." -ForegroundColor Green
    }
} catch {
    Write-Warning "Docker não pôde ser verificado ou não está disponível. Certifique-se de que o PostgreSQL está rodando localmente na porta 5432."
}
Pop-Location

# 2. Configurações de ambiente para o .NET 10
$env:DOTNET_CLI_HOME = Join-Path $WorkspaceRoot ".dotnet"
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = "1"
$env:DOTNET_NOLOGO = "1"
$env:NUGET_PACKAGES = Join-Path $WorkspaceRoot ".nuget\packages"

# 3. Iniciar Backend
Write-Host "[2/3] Iniciando Backend .NET 10 (http://127.0.0.1:5000)..." -ForegroundColor Yellow
$BackendPath = Join-Path $WorkspaceRoot "src\backend\KnowledgeHub.Api"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$BackendPath'; `$env:DOTNET_CLI_HOME='$($env:DOTNET_CLI_HOME)'; `$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1'; `$env:DOTNET_NOLOGO='1'; `$env:NUGET_PACKAGES='$($env:NUGET_PACKAGES)'; dotnet run --no-restore"

# 4. Iniciar Frontend (quando a pasta src/frontend existir)
$FrontendPath = Join-Path $WorkspaceRoot "src\frontend"
if (Test-Path (Join-Path $FrontendPath "package.json")) {
    Write-Host "[3/3] Iniciando Frontend Angular (http://localhost:4200)..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$FrontendPath'; pnpm start"
} else {
    Write-Host "[3/3] Frontend Angular ainda não inicializado nesta etapa." -ForegroundColor DarkGray
}

Write-Host "`nKnowledge Hub iniciado com sucesso!" -ForegroundColor Green
Write-Host "API: http://127.0.0.1:5000/api/health" -ForegroundColor Cyan
