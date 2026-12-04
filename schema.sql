PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY,
    nome_completo TEXT NOT NULL,
    telefone TEXT NOT NULL,
    endereco TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    senha_hash TEXT NOT NULL DEFAULT '',
    documento_hash TEXT,
    tipo_perfil TEXT NOT NULL CHECK (tipo_perfil IN ('Trabalhador', 'Contratante', 'Admin')),
    funcao_principal TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Inativo')),
    data_cadastro TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vagas (
    id INTEGER PRIMARY KEY,
    contratante_id INTEGER NOT NULL REFERENCES usuarios(id),
    titulo TEXT NOT NULL,
    tipo_vaga TEXT NOT NULL,
    valor_dia INTEGER NOT NULL CHECK (valor_dia > 0), -- centavos
    localizacao TEXT NOT NULL,
    logradouro TEXT NOT NULL DEFAULT '',
    numero TEXT NOT NULL DEFAULT '',
    complemento TEXT NOT NULL DEFAULT '',
    cep TEXT NOT NULL DEFAULT '',
    latitude REAL,
    longitude REAL,
    vaga_exemplo INTEGER NOT NULL DEFAULT 0 CHECK (vaga_exemplo IN (0, 1)),
    status_vaga TEXT NOT NULL DEFAULT 'Ativa' CHECK (status_vaga IN ('Ativa', 'Arquivada')),
    data_criacao TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS candidaturas_escrow (
    id INTEGER PRIMARY KEY,
    vaga_id INTEGER NOT NULL REFERENCES vagas(id),
    trabalhador_id INTEGER NOT NULL REFERENCES usuarios(id),
    valor_retido INTEGER NOT NULL DEFAULT 0 CHECK (valor_retido = 0),
    status_pagamento TEXT NOT NULL DEFAULT 'Sem pagamento',
    validacao_contratante INTEGER NOT NULL DEFAULT 0,
    validacao_trabalhador INTEGER NOT NULL DEFAULT 0,
    data_candidatura TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (vaga_id, trabalhador_id)
);

CREATE TABLE IF NOT EXISTS sessoes (
    token TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    expira_em INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS atividade (
    id INTEGER PRIMARY KEY,
    acao TEXT NOT NULL,
    perfil TEXT NOT NULL,
    recurso TEXT NOT NULL,
    autor_id INTEGER,
    detalhe TEXT,
    data TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
