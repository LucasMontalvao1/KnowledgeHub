# 🧠 Knowledge Hub

> **Base de Conhecimento Técnico Local e Assistente RAG de Alta Performance para Engenharia de Software.**

O **Knowledge Hub** é uma aplicação projetada para engenheiros de software que necessitam de uma base técnica centralizada, rápida e estritamente privada. Permite catalogar procedimentos operacionais, documentações técnicas, chamados resolvidos e importar manuais/arquivos (PDF, DOCX, PPTX).

Conta com uma **engine de busca híbrida local (Reciprocal Rank Fusion - RRF)** que combina busca vetorial semântica (*pgvector*) e busca textual (*full-text search / trigramas*), integrada a um assistente inteligente com **Groq API** para responder dúvidas citando as fontes exatas da sua documentação.

---

## ⚡ Principais Características

- **100% Local-First & Seguro:** O banco de dados, o armazenamento de arquivos e os embeddings rodam localmente. O backend é vinculado exclusivamente à interface de loopback (`127.0.0.1`), bloqueando qualquer tentativa de acesso externo na rede local.
- **RAG Híbrido com RRF (Reciprocal Rank Fusion):** Recuperação de trechos unindo relevância semântica vetorial e exatidão lexical (palavras-chave).
- **Embeddings Neurais Locais:** Suporte a embeddings neurais locais utilizando o modelo `multilingual-e5-small` via **ONNX Runtime** (com fallback gracioso caso o modelo não esteja baixado).
- **Processamento Assíncrono em Background:** Importação de arquivos pesados (PDF, DOCX, PPTX) com extração de texto estruturado, chunking com overlap inteligente, deduplicação por hash SHA-256 e fila em memória sem travamento da API (`System.Threading.Channels`).
- **Assistente IA com Groq:** Síntese rápida e precisa de respostas baseada exclusivamente nos trechos encontrados na base local, formatando a resposta em Markdown com destaque de sintaxe e exibindo cards das fontes citadas.
- **Clean Architecture & SOLID:** Código desacoplado, Minimal APIs organizadas por domínio, Dapper para alta performance de banco e Angular moderno com **Signals** e **Tailwind CSS v4**.

---

## 🛠️ Stack Tecnológica

### Backend (.NET 10)
- **Framework:** ASP.NET Core (.NET 10) Minimal APIs
- **Persistência & Acesso a Dados:** PostgreSQL 16 com Dapper e extensões `vector` (pgvector) e `pg_trgm`
- **Extração de Documentos:** `PdfPig` (PDF) e `DocumentFormat.OpenXml` (DOCX e PPTX)
- **Embeddings Neurais:** `Microsoft.ML.OnnxRuntime` (`multilingual-e5-small`, 384 dimensões)
- **Integração IA:** `Groq API` (Llama / Mixtral / GPT-OSS) com injeção de prompt restritivo e citações de fontes
- **Segurança:** `LoopbackSecurityMiddleware` e sanitização contra Path Traversal no storage

### Frontend (Angular 20)
- **Framework:** Angular 20 (Standalone Components, Signals, `inject()` API)
- **Estilização:** Tailwind CSS v4 com motor de alta performance `@tailwindcss/postcss`
- **Visualização de Conteúdo:** Renderizador customizado de Markdown com suporte a blocos de código monoespaçados, listas, títulos e badges
- **Roteamento:** Lazy Loading modular por funcionalidade

### Infraestrutura
- **Banco de Dados:** Docker Compose (`pgvector/pgvector:pg16`) com script de inicialização automática de tabelas e índices (`HNSW` e `GIN`)

---

## 📐 Arquitetura da Solução

```mermaid
flowchart TD
    subgraph Frontend["Frontend (Angular 20 + Tailwind v4)"]
        UI["SPA em http://localhost:4200"]
    end

    subgraph Backend["Backend (ASP.NET Core .NET 10 - http://127.0.0.1:5000)"]
        MW["LoopbackSecurityMiddleware"]
        API["Endpoints Modulares (Minimal API)"]
        CH["FileImportChannel (BackgroundService)"]
        EXT["TextExtractorService (PdfPig / OpenXml)"]
        EMB["EmbeddingService (ONNX Runtime)"]
        RAG["GroqAssistantService (RRF Search + Prompt)"]
    end

    subgraph Storage["Storage & Dados Locais"]
        PG[("PostgreSQL 16 + pgvector\n(HNSW & GIN Indexes)")]
        FS["Sistema de Arquivos Local\n(storage/originals & attachments)"]
        MODELS["Modelos ONNX Locais\n(models/multilingual-e5-small)"]
    end

    subgraph External["Serviço Externo (Opcional)"]
        GROQ["Groq Cloud API\n(Apenas Pergunta + Trechos Recuperados)"]
    end

    UI -->|HTTP / JSON| MW
    MW --> API
    API -->|Upload| CH
    CH --> EXT
    EXT --> EMB
    EMB -->|Vetores 384d| PG
    API -->|Dapper Queries| PG
    API -->|Arquivos| FS
    EMB -.->|Lê modelo| MODELS
    API -->|Pergunta + RAG| RAG
    RAG -->|Busca Híbrida RRF| PG
    RAG -->|Payload restrito| GROQ
```

---

## 📂 Estrutura de Pastas

```text
KnowledgeHub/
├── docker-compose.yml              # Configuração do PostgreSQL 16 com pgvector
├── scripts/
│   ├── init-db.sql                 # DDL de criação de tabelas, índices HNSW e GIN
│   ├── download-models.ps1         # Script para baixar modelo ONNX e tokenizer
│   └── run-local.ps1               # Script de orquestração local (sobe DB, API e SPA)
├── models/                         # Modelos de embeddings locais (ignorado no git)
├── storage/                        # Armazenamento físico de anexos e arquivos originais
│   ├── originals/
│   └── attachments/
├── src/
│   ├── backend/
│   │   ├── KnowledgeHub.slnx       # Solução .NET
│   │   ├── KnowledgeHub.Core/      # Entidades de domínio, DTOs e Interfaces
│   │   ├── KnowledgeHub.Infrastructure/ # Repositórios Dapper, Storage, ONNX e Extratores
│   │   └── KnowledgeHub.Api/       # Program.cs, Endpoints/, Workers e Middlewares
│   └── frontend/
│       ├── package.json
│       ├── angular.json
│       └── src/app/
│           ├── core/               # Serviços de API e Modelos TypeScript
│           ├── layout/             # Sidebar e casca da aplicação
│           └── features/           # Telas: Home, Procedures, Documents, Tickets, Assistant
└── README.md
```

---

## 🚀 Como Executar o Projeto

### 🐳 Opção 1: 100% no Docker (Recomendado — Um clique no Docker Desktop)

Você pode rodar todo o ecossistema (**Banco + Backend API + Frontend SPA**) em containers Docker isolados:

1. **Abra o Docker Desktop** no seu computador.
2. Na raiz do projeto, execute:
   ```powershell
   docker compose up -d --build
   ```
   *(Ou se já tiver gerado os builds uma vez, basta clicar no botão **Play / Start** da stack `knowledgehub` dentro do Docker Desktop!)*
3. Acesse no navegador:
   - **Frontend:** [http://localhost:4200](http://localhost:4200)
   - **API Health:** [http://localhost:5000/api/health](http://localhost:5000/api/health)

> **Dica:** Os arquivos anexados ficam salvos na pasta `./storage` do seu PC e os dados do banco ficam persistidos no volume `knowledgehub_postgres_data`, então nada é perdido ao reiniciar os containers.

---

### 💻 Opção 2: Modo de Desenvolvimento Local (Híbrido)

#### A. Inicializar o Banco de Dados (Docker)
```powershell
docker compose up -d postgres
```
O PostgreSQL estará disponível em `localhost:5432` com usuário `postgres` e senha `postgrespassword`. A tabela `search_chunks` e as extensões `vector` e `pg_trgm` serão criadas automaticamente.

#### B. Baixar os Modelos Neurais ONNX (Opcional, mas Recomendado)
Para habilitar a busca semântica neural completa:
```powershell
.\scripts\download-models.ps1
```
> **Nota:** Se você optar por não baixar o modelo, o Knowledge Hub operará automaticamente no **Modo Fallback**, utilizando a busca textual ponderada via trigramas e pontuações lexicais sem quebrar o sistema.

#### C. Configurar a Chave da Groq (Opcional para o Assistente)
Para utilizar a funcionalidade do Assistente RAG:
```powershell
# Opção 1: Definir como variável de ambiente da sessão
$env:GROQ_API_KEY = "gsk_sua_chave_groq_aqui"

# Opção 2: Criar arquivo appsettings.Local.json em src/backend/KnowledgeHub.Api/ (ignorado pelo git)
# {
#   "Ai": {
#     "Groq": {
#       "ApiKey": "gsk_sua_chave_groq_aqui"
#     }
#   }
# }
```

#### D. Executar o Backend
```powershell
cd src\backend\KnowledgeHub.Api
dotnet run
```
API disponível em: `http://127.0.0.1:5000/api/health`

#### E. Executar o Frontend
```powershell
cd src\frontend
pnpm install
pnpm start
```
Acesse no seu navegador: `http://localhost:4200`

---

## 🔍 Endpoints da API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/health` | Status da API, conexão com banco e verificação de extensões (`vector`, `pg_trgm`) |
| `GET` | `/api/projects` | Listagem de projetos cadastrados |
| `GET` | `/api/procedures` | Listagem de procedimentos (suporta filtros por projeto e categoria) |
| `POST` | `/api/procedures` | Criação de procedimento com indexação imediata |
| `GET` | `/api/procedures/{id}/attachments` | Listagem de anexos e prints de apoio do procedimento |
| `POST` | `/api/procedures/{id}/attachments` | Upload de anexo multipart para procedimento |
| `GET` | `/api/documents` | Listagem de documentações e manuais importados |
| `POST` | `/api/files/import` | Upload e enfileiramento assíncrono de arquivo (PDF, DOCX, PPTX) |
| `POST` | `/api/documents/{id}/retry` | Reenfileira reprocessamento de documento em caso de erro |
| `GET` | `/api/tickets` | Consulta de chamados e soluções anteriores |
| `GET` | `/api/search?q={termo}` | Busca híbrida global unificada |
| `GET` | `/api/assistant/status` | Verifica se a Groq API e modelo ONNX local estão ativos |
| `POST` | `/api/assistant/ask` | Consulta o assistente RAG com histórico e citações de fontes |
| `POST` | `/api/assistant/reindex-all` | Reindexação em lote de toda a base de documentos e procedimentos |

---

## 🔒 Princípios de Segurança e Privacidade

1. **Vínculo Exclusivo em Loopback:** O Kestrel escuta estritamente no endereço `127.0.0.1`. Chamadas para `0.0.0.0` ou IPs de rede local são rejeitadas pelo `LoopbackSecurityMiddleware`.
2. **CORS Fechado:** Permissões de CORS restritas a `http://localhost:4200` e `http://127.0.0.1:4200`.
3. **Privacidade de Dados:** Apenas o **conteúdo recuperado estritamente relevante** para a pergunta é enviado para a API da Groq no momento da síntese. Nenhum dado de banco completo é exportado ou compartilhado.
4. **Proteção Contra Path Traversal:** O serviço de armazenamento local valida e resolve o caminho canônico de arquivos, impedindo a leitura ou escrita fora da raiz `storage/`.

---

## 📄 Licença

Este projeto é de uso pessoal e privado, desenvolvido sob os padrões de Clean Code, SOLID e práticas modernas de engenharia de software local-first.
