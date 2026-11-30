# ==============================================================================
# Knowledge Hub — Download do Modelo de Embeddings ONNX (multilingual-e5-small)
# ==============================================================================
# Este script baixa o modelo multilingual-e5-small (ONNX) e o tokenizer para a
# pasta models/ na raiz do projeto.
# ==============================================================================

$ErrorActionPreference = "Stop"

$RootPath = Resolve-Path "$PSScriptRoot\.."
$ModelsDir = Join-Path $RootPath "models"

if (-not (Test-Path $ModelsDir)) {
    New-Item -ItemType Directory -Path $ModelsDir -Force | Out-Null
    Write-Host "[+] Diretório criado: $ModelsDir" -ForegroundColor Green
}

$ModelFile = Join-Path $ModelsDir "multilingual-e5-small.onnx"
$TokenizerFile = Join-Path $ModelsDir "tokenizer.json"

# URLs Hugging Face (intfloat/multilingual-e5-small ONNX)
$ModelUrl = "https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/onnx/model.onnx"
$TokenizerUrl = "https://huggingface.co/intfloat/multilingual-e5-small/resolve/main/tokenizer.json"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Knowledge Hub — Download do Modelo ONNX" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Download do Tokenizer
if (Test-Path $TokenizerFile) {
    Write-Host "[OK] Tokenizer já existe: $TokenizerFile" -ForegroundColor Yellow
} else {
    Write-Host "[*] Baixando tokenizer.json (~17 MB)..." -ForegroundColor White
    Invoke-WebRequest -Uri $TokenizerUrl -OutFile $TokenizerFile -UseBasicParsing
    Write-Host "[OK] Tokenizer salvo com sucesso." -ForegroundColor Green
}

# 2. Download do Modelo ONNX
if (Test-Path $ModelFile) {
    Write-Host "[OK] Modelo ONNX já existe: $ModelFile" -ForegroundColor Yellow
} else {
    Write-Host "[*] Baixando multilingual-e5-small.onnx (~470 MB)..." -ForegroundColor White
    Write-Host "    Isso pode levar alguns minutos dependendo da sua conexão..." -ForegroundColor Gray
    Invoke-WebRequest -Uri $ModelUrl -OutFile $ModelFile -UseBasicParsing
    Write-Host "[OK] Modelo ONNX salvo com sucesso." -ForegroundColor Green
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Download concluído! O Knowledge Hub usará os embeddings locais." -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan
