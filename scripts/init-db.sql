-- =============================================================================
-- KNOWLEDGE HUB - SCRIPT DE INICIALIZAÇÃO DO BANCO DE DADOS (PostgreSQL + pgvector)
-- =============================================================================

-- 1. Habilitação das extensões essenciais
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 2. Tabela: projects
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    description TEXT NULL,
    color_hex VARCHAR(7) NOT NULL DEFAULT '#6366F1',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT UQ_projects_name UNIQUE (name)
);

CREATE INDEX IF NOT EXISTS idx_projects_name_trgm ON projects USING gin (name gin_trgm_ops);

-- 3. Tabela: categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(80) NOT NULL,
    target_type VARCHAR(20) NOT NULL DEFAULT 'Both',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT UQ_categories_name_type UNIQUE (name, target_type),
    CONSTRAINT CHK_categories_target_type CHECK (target_type IN ('Document', 'Procedure', 'Both'))
);

-- 4. Tabela: tags
CREATE TABLE IF NOT EXISTS tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT UQ_tags_name UNIQUE (name)
);

CREATE INDEX IF NOT EXISTS idx_tags_name_trgm ON tags USING gin (name gin_trgm_ops);

-- 5. Tabela: documents
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    content_markdown TEXT NOT NULL DEFAULT '',
    category_id UUID NULL REFERENCES categories(id) ON DELETE SET NULL,
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    source_type VARCHAR(20) NOT NULL DEFAULT 'Manual',
    file_hash_sha256 VARCHAR(64) NULL,
    original_file_name VARCHAR(260) NULL,
    original_file_path VARCHAR(500) NULL,
    original_file_size BIGINT NULL,
    processing_status VARCHAR(20) NOT NULL DEFAULT 'Completed',
    processing_error TEXT NULL,
    search_vector TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('portuguese', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('portuguese', coalesce(content_markdown, '')), 'C')
    ) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT CHK_documents_source_type CHECK (source_type IN ('Manual', 'Imported_PDF', 'Imported_DOCX', 'Imported_PPTX')),
    CONSTRAINT CHK_documents_processing_status CHECK (processing_status IN ('Pending', 'Processing', 'Completed', 'Failed'))
);

CREATE INDEX IF NOT EXISTS idx_documents_category_id ON documents (category_id);
CREATE INDEX IF NOT EXISTS idx_documents_file_hash ON documents (file_hash_sha256) WHERE file_hash_sha256 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_documents_search_vector ON documents USING gin (search_vector);
CREATE INDEX IF NOT EXISTS idx_documents_title_trgm ON documents USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents (processing_status);

-- 6. Tabela: procedures
CREATE TABLE IF NOT EXISTS procedures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    description TEXT NULL,
    prerequisites TEXT NULL,
    steps_markdown TEXT NOT NULL DEFAULT '',
    code_examples TEXT NULL,
    notes TEXT NULL,
    category_id UUID NULL REFERENCES categories(id) ON DELETE SET NULL,
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    search_vector TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('portuguese', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('portuguese', coalesce(description, '')), 'B') ||
        setweight(to_tsvector('portuguese', coalesce(steps_markdown, '')), 'C') ||
        setweight(to_tsvector('portuguese', coalesce(code_examples, '')), 'D')
    ) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_procedures_category_id ON procedures (category_id);
CREATE INDEX IF NOT EXISTS idx_procedures_search_vector ON procedures USING gin (search_vector);
CREATE INDEX IF NOT EXISTS idx_procedures_title_trgm ON procedures USING gin (title gin_trgm_ops);

-- 7. Tabela: tickets
CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number VARCHAR(50) NOT NULL,
    jira_url VARCHAR(500) NULL,
    notes TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT UQ_tickets_number UNIQUE (ticket_number)
);

CREATE INDEX IF NOT EXISTS idx_tickets_number_trgm ON tickets USING gin (ticket_number gin_trgm_ops);

-- 8. Tabelas Associativas N:N
CREATE TABLE IF NOT EXISTS project_documents (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, document_id)
);

CREATE TABLE IF NOT EXISTS project_procedures (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    procedure_id UUID NOT NULL REFERENCES procedures(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, procedure_id)
);

CREATE TABLE IF NOT EXISTS document_tags (
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (document_id, tag_id)
);

CREATE TABLE IF NOT EXISTS procedure_tags (
    procedure_id UUID NOT NULL REFERENCES procedures(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (procedure_id, tag_id)
);

CREATE TABLE IF NOT EXISTS ticket_projects (
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (ticket_id, project_id)
);

CREATE TABLE IF NOT EXISTS ticket_documents (
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (ticket_id, document_id)
);

-- 9. Tabela: document_attachments
CREATE TABLE IF NOT EXISTS document_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    file_name VARCHAR(260) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doc_attachments_doc_id ON document_attachments (document_id);

-- 10. Tabela: procedure_attachments
CREATE TABLE IF NOT EXISTS procedure_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    procedure_id UUID NOT NULL REFERENCES procedures(id) ON DELETE CASCADE,
    file_name VARCHAR(260) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_proc_attachments_proc_id ON procedure_attachments (procedure_id);

-- 11. Tabela Unificada: search_chunks (Com tsvector gerado e pgvector 384d)
CREATE TABLE IF NOT EXISTS search_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NULL REFERENCES documents(id) ON DELETE CASCADE,
    procedure_id UUID NULL REFERENCES procedures(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    chunk_content TEXT NOT NULL,
    source_reference VARCHAR(150) NULL,
    embedding vector(384) NOT NULL,
    search_vector TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('portuguese', coalesce(chunk_content, ''))
    ) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT CHK_search_chunks_owner CHECK (
        (document_id IS NOT NULL AND procedure_id IS NULL) OR 
        (document_id IS NULL AND procedure_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_search_chunks_doc_id ON search_chunks (document_id);
CREATE INDEX IF NOT EXISTS idx_search_chunks_proc_id ON search_chunks (procedure_id);
CREATE INDEX IF NOT EXISTS idx_search_chunks_search_vector ON search_chunks USING gin (search_vector);
CREATE INDEX IF NOT EXISTS idx_search_chunks_embedding_hnsw ON search_chunks USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- 12. Carga inicial de categorias padrão
INSERT INTO categories (name, target_type, is_default)
VALUES 
    ('Manuais', 'Document', TRUE),
    ('Topologias', 'Document', TRUE),
    ('Arquitetura', 'Document', TRUE),
    ('Banco de Dados', 'Both', TRUE),
    ('Infraestrutura', 'Both', TRUE),
    ('Integrações', 'Both', TRUE),
    ('Anotações Gerais', 'Document', TRUE),
    ('Operacional e Debug', 'Procedure', TRUE)
ON CONFLICT (name, target_type) DO NOTHING;
