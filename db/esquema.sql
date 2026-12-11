-- Esquema do Tribuna. Idempotente: `npm run banco` pode rodar quantas vezes quiser.
-- Datas em DATETIME sem fuso: valem como horário de Brasília, igual à API da Câmara.

CREATE TABLE IF NOT EXISTS parlamentares (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  casa        ENUM('camara', 'senado') NOT NULL,
  id_oficial  INT UNSIGNED NOT NULL,          -- id na API da Casa
  nome        VARCHAR(200) NOT NULL,
  partido     VARCHAR(30)  NOT NULL,
  uf          CHAR(2)      NOT NULL,
  ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY casa_id_oficial (casa, id_oficial)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS temas (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug            VARCHAR(80)  NOT NULL UNIQUE,
  nome            VARCHAR(200) NOT NULL,
  tipo            ENUM('tema', 'projeto') NOT NULL DEFAULT 'tema',
  descricao       TEXT NULL,                  -- orientação para a IA
  palavras_chave  JSON NOT NULL,              -- lista de strings
  ementa          TEXT NULL,                  -- só projeto
  link            VARCHAR(500) NULL,          -- só projeto
  ativo           BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Um discurso. Guarda a transcrição inteira para reprocessar quando surgir tema novo.
-- Mudou depois de criada? Acrescente a alteração também em scripts/banco.mjs (ALTERACOES).
CREATE TABLE IF NOT EXISTS falas (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  -- Câmara: CD-<id do deputado>-<AAAAMMDDHHMM>; Senado: SF-<código do pronunciamento>.
  codigo_oficial    VARCHAR(64) NOT NULL,
  parlamentar_id    INT UNSIGNED NOT NULL,
  partido           VARCHAR(30) NULL,              -- filiação na época (gravada na coleta; não muda depois)
  uf                CHAR(2) NULL,
  data              DATETIME NOT NULL,
  hora_conhecida    BOOLEAN NOT NULL DEFAULT TRUE, -- Senado só informa a data
  tipo              VARCHAR(100) NOT NULL DEFAULT '',
  transcricao       MEDIUMTEXT NULL,
  link_transcricao  VARCHAR(500) NULL,          -- texto oficial da fala (notas taquigráficas)
  link_diario       VARCHAR(500) NULL,          -- Diário da Casa; publicado dias depois
  link_sessao       VARCHAR(500) NULL,
  link_video        VARCHAR(500) NULL,
  segundo_video     INT UNSIGNED NULL,          -- onde a fala começa no vídeo
  link_trecho_video VARCHAR(500) NULL,          -- vídeo só da fala, cortado pela Câmara
  -- Seleção (IA ou palavras-chave). NULL = ainda não analisada; volta a NULL se a transcrição mudar.
  analisada_em      DATETIME NULL,
  analise_motor     VARCHAR(120) NULL,          -- ex.: gemini/gemini-2.5-flash, palavras-chave
  analise_nota      VARCHAR(500) NULL,          -- por que não virou citação, quando for o caso
  criado_em         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY codigo_oficial (codigo_oficial),
  KEY parlamentar_data (parlamentar_id, data),
  KEY data (data),
  KEY analisada_em (analisada_em),
  CONSTRAINT falas_parlamentar FOREIGN KEY (parlamentar_id) REFERENCES parlamentares (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- O id é texto (ex.: c160575-202612041232) porque aparece na URL /citacao/[id].
CREATE TABLE IF NOT EXISTS citacoes (
  id              VARCHAR(64) PRIMARY KEY,
  fala_id         INT UNSIGNED NOT NULL,
  trecho          TEXT NOT NULL,              -- literal, nunca editado
  contexto        MEDIUMTEXT NOT NULL,        -- parágrafo de onde o trecho saiu
  motor           VARCHAR(120) NULL,          -- quem escolheu o trecho (ex.: gemini/gemini-2.5-flash)
  motivo          VARCHAR(500) NULL,          -- justificativa da IA, para quem revisa
  status          ENUM('pendente', 'publicada', 'descartada') NOT NULL DEFAULT 'pendente',
  decidido_em     DATETIME NULL,
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY status (status),
  CONSTRAINT citacoes_fala FOREIGN KEY (fala_id) REFERENCES falas (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS citacao_temas (
  citacao_id  VARCHAR(64)  NOT NULL,
  tema_id     INT UNSIGNED NOT NULL,
  PRIMARY KEY (citacao_id, tema_id),
  CONSTRAINT ct_citacao FOREIGN KEY (citacao_id) REFERENCES citacoes (id) ON DELETE CASCADE,
  CONSTRAINT ct_tema    FOREIGN KEY (tema_id)    REFERENCES temas (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Configurações do painel (motor de IA, agendamento). Uma linha por chave, valor em JSON.
CREATE TABLE IF NOT EXISTS configuracoes (
  chave         VARCHAR(60) PRIMARY KEY,
  valor         JSON NOT NULL,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Configurações do site editáveis pelo admin (/admin/configuracoes): o formulário é montado a partir
-- daqui (nome, descrição, tipo, limites). Cada item é definido abaixo, no código: `npm run banco`
-- cria o que faltar e atualiza nome/descrição/tipo/limites, sem tocar no valor escolhido pelo admin.
-- Regras de tipo e conversão em lib/parametros.mjs.
CREATE TABLE IF NOT EXISTS parametros (
  chave         VARCHAR(60)  PRIMARY KEY,
  nome          VARCHAR(120) NOT NULL,
  descricao     VARCHAR(500) NOT NULL DEFAULT '',
  tipo          ENUM('numero', 'texto', 'texto_longo', 'booleano') NOT NULL,
  valor         TEXT         NOT NULL,
  padrao        TEXT         NOT NULL,
  minimo        INT          NULL,
  maximo        INT          NULL,
  unidade       VARCHAR(30)  NULL,
  ordem         SMALLINT     NOT NULL DEFAULT 0,
  atualizado_em DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO parametros (chave, nome, descricao, tipo, valor, padrao, minimo, maximo, unidade, ordem) VALUES
  ('stories_dias', 'Dias das novidades (stories)',
   'Falas dos últimos N dias (pela data da fala, em dias de Brasília) aparecem nas novidades do topo do feed. Com 1, entram as falas de hoje e de ontem.',
   'numero', '14', '14', 1, 365, 'dias', 10)
AS novo ON DUPLICATE KEY UPDATE
  nome = novo.nome, descricao = novo.descricao, tipo = novo.tipo, padrao = novo.padrao,
  minimo = novo.minimo, maximo = novo.maximo, unidade = novo.unidade, ordem = novo.ordem;

-- Cada rodada de coleta + seleção (manual, agendada ou pelo terminal). Horários em Brasília.
CREATE TABLE IF NOT EXISTS execucoes (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  origem            ENUM('manual', 'agendada', 'terminal', 'avulsa') NOT NULL,
  motor             VARCHAR(120) NOT NULL,
  dias              SMALLINT UNSIGNED NOT NULL,
  filtros           JSON NULL, -- só na avulsa: { parlamentares, temas, de, ate }, com nomes para o histórico
  inicio            DATETIME NOT NULL,
  fim               DATETIME NULL,
  status            ENUM('rodando', 'ok', 'erro', 'interrompida') NOT NULL DEFAULT 'rodando',
  falas_lidas       INT UNSIGNED NOT NULL DEFAULT 0,
  falas_novas       INT UNSIGNED NOT NULL DEFAULT 0,
  analisadas        INT UNSIGNED NOT NULL DEFAULT 0,
  citacoes_novas    INT UNSIGNED NOT NULL DEFAULT 0,
  rejeitadas        INT UNSIGNED NOT NULL DEFAULT 0, -- trecho da IA que não bate com o texto oficial
  erros             INT UNSIGNED NOT NULL DEFAULT 0,
  log               MEDIUMTEXT NULL,
  KEY inicio (inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Uma linha por chamada à IA (Gemini, OpenRouter, Claude Code). execucao_id NULL = teste do motor.
-- entrada inclui entrada_cache. custo_origem: api (devolvido pela API), tabela (catálogo do
-- OpenRouter), manual (preço do admin), sem_preco. preco: US$ por token usado no cálculo.
-- Sem chave estrangeira: o histórico de custo fica mesmo se a fala ou a execução sumir.
CREATE TABLE IF NOT EXISTS uso_ia (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  execucao_id    INT UNSIGNED NULL,
  teste          BOOLEAN NOT NULL DEFAULT FALSE,
  fala_id        INT UNSIGNED NULL,
  motor          VARCHAR(30) NOT NULL,
  modelo         VARCHAR(120) NOT NULL,
  entrada        INT UNSIGNED NOT NULL DEFAULT 0,
  entrada_cache  INT UNSIGNED NOT NULL DEFAULT 0,
  saida          INT UNSIGNED NOT NULL DEFAULT 0,
  raciocinio     INT UNSIGNED NOT NULL DEFAULT 0,
  custo_usd      DECIMAL(14,8) NULL,
  custo_origem   ENUM('api', 'tabela', 'manual', 'sem_preco') NOT NULL,
  preco          JSON NULL,
  id_externo     VARCHAR(120) NULL,
  criado_em      DATETIME NOT NULL,
  KEY criado_em (criado_em),
  KEY execucao (execucao_id),
  KEY modelo_origem (motor, modelo, custo_origem)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Preço informado pelo admin para modelo sem preço na API nem no catálogo. US$ por milhão de tokens.
CREATE TABLE IF NOT EXISTS precos_ia (
  motor          VARCHAR(30) NOT NULL,
  modelo         VARCHAR(120) NOT NULL,
  entrada        DECIMAL(12,6) NOT NULL,
  entrada_cache  DECIMAL(12,6) NOT NULL,
  saida          DECIMAL(12,6) NOT NULL,
  atualizado_em  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (motor, modelo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Etapa 5 (Bluesky, Telegram). Ainda sem uso.
CREATE TABLE IF NOT EXISTS publicacoes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  citacao_id  VARCHAR(64) NOT NULL,
  canal       VARCHAR(30) NOT NULL,
  status      ENUM('pendente', 'publicada', 'erro') NOT NULL DEFAULT 'pendente',
  link        VARCHAR(500) NULL,
  criado_em   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY citacao_canal (citacao_id, canal),
  CONSTRAINT publicacoes_citacao FOREIGN KEY (citacao_id) REFERENCES citacoes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Estatísticas anônimas: só totais por dia (Brasília). Nada que identifique o visitante (sem IP,
-- user-agent, cookie ou horário). alvo: id da citação, "casa:id_oficial" do parlamentar, slug do tema, sigla do partido ou UF.
-- canal: origem da abertura (wa, busca, direto...) ou rede do compartilhamento/prévia.
CREATE TABLE IF NOT EXISTS estatisticas_diarias (
  dia     DATE NOT NULL,
  evento  ENUM('abertura', 'compartilhamento', 'previa') NOT NULL,
  pagina  ENUM('citacao', 'parlamentar', 'tema', 'partido', 'uf') NOT NULL,
  alvo    VARCHAR(80) NOT NULL,
  canal   VARCHAR(12) NOT NULL DEFAULT '',
  total   INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, evento, pagina, alvo, canal),
  KEY alvo (pagina, alvo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
