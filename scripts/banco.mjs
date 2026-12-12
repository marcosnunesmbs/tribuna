// Uso: npm run banco   (cria as tabelas e aplica as alterações que faltarem; não apaga dados)
import { readFile } from 'node:fs/promises';
import { conectar } from './conexao.mjs';

// Alterações em tabelas que já existiam. Cada uma confere se já foi aplicada.
// Bancos novos já nascem com o esquema final (db/esquema.sql) e pulam todas.
const ALTERACOES = [
  {
    nome: 'falas.codigo_oficial',
    aplicada: (db) => existeColuna(db, 'falas', 'codigo_oficial'),
    sql: [
      'ALTER TABLE falas ADD COLUMN codigo_oficial VARCHAR(64) NULL AFTER id',
      `UPDATE falas f JOIN parlamentares p ON p.id = f.parlamentar_id
          SET f.codigo_oficial = CONCAT('CD-', p.id_oficial, '-', DATE_FORMAT(f.data, '%Y%m%d%H%i'))
        WHERE p.casa = 'camara'`,
      'ALTER TABLE falas MODIFY codigo_oficial VARCHAR(64) NOT NULL, ADD UNIQUE KEY codigo_oficial (codigo_oficial)',
    ],
  },
  {
    // Senado: o mesmo senador fala várias vezes na mesma sessão, com a mesma data.
    nome: 'falas: parlamentar_data deixa de ser única',
    aplicada: async (db) => !(await indiceUnico(db, 'falas', 'parlamentar_data')),
    sql: ['ALTER TABLE falas DROP INDEX parlamentar_data, ADD KEY parlamentar_data (parlamentar_id, data)'],
  },
  {
    nome: 'falas.hora_conhecida',
    aplicada: (db) => existeColuna(db, 'falas', 'hora_conhecida'),
    sql: ['ALTER TABLE falas ADD COLUMN hora_conhecida BOOLEAN NOT NULL DEFAULT TRUE AFTER data'],
  },
  {
    nome: 'falas.link_diario',
    aplicada: (db) => existeColuna(db, 'falas', 'link_diario'),
    sql: ['ALTER TABLE falas ADD COLUMN link_diario VARCHAR(500) NULL AFTER link_transcricao'],
  },
  {
    nome: 'falas.segundo_video',
    aplicada: (db) => existeColuna(db, 'falas', 'segundo_video'),
    sql: ['ALTER TABLE falas ADD COLUMN segundo_video INT UNSIGNED NULL AFTER link_video'],
  },
  {
    nome: 'falas.link_trecho_video',
    aplicada: (db) => existeColuna(db, 'falas', 'link_trecho_video'),
    sql: ['ALTER TABLE falas ADD COLUMN link_trecho_video VARCHAR(500) NULL AFTER segundo_video'],
  },
  {
    // Falas que já existiam foram escolhidas por palavras-chave: ficam como analisadas,
    // para a IA não gastar chamadas com elas (e não trocar citações pendentes sem aviso).
    nome: 'falas.analisada_em',
    aplicada: (db) => existeColuna(db, 'falas', 'analisada_em'),
    sql: [
      `ALTER TABLE falas ADD COLUMN analisada_em DATETIME NULL AFTER segundo_video,
         ADD COLUMN analise_motor VARCHAR(120) NULL AFTER analisada_em,
         ADD COLUMN analise_nota VARCHAR(500) NULL AFTER analise_motor,
         ADD KEY analisada_em (analisada_em)`,
      `UPDATE falas SET analisada_em = criado_em, analise_motor = 'palavras-chave'`,
    ],
  },
  {
    nome: 'citacoes.motor e motivo',
    aplicada: (db) => existeColuna(db, 'citacoes', 'motor'),
    sql: [
      `ALTER TABLE citacoes ADD COLUMN motor VARCHAR(120) NULL AFTER contexto,
         ADD COLUMN motivo VARCHAR(500) NULL AFTER motor`,
      `UPDATE citacoes SET motor = 'palavras-chave'`,
    ],
  },
  {
    // Partido e UF da época de cada fala. As falas antigas recebem o cadastro atual (melhor informação disponível).
    nome: 'falas.partido e uf',
    aplicada: (db) => existeColuna(db, 'falas', 'partido'),
    sql: [
      'ALTER TABLE falas ADD COLUMN partido VARCHAR(30) NULL AFTER parlamentar_id, ADD COLUMN uf CHAR(2) NULL AFTER partido',
      'UPDATE falas f JOIN parlamentares p ON p.id = f.parlamentar_id SET f.partido = p.partido, f.uf = p.uf',
    ],
  },
  {
    nome: 'estatisticas_diarias: páginas de partido e de UF',
    aplicada: async (db) => {
      const [r] = await db.query(
        `SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'estatisticas_diarias' AND COLUMN_NAME = 'pagina'`,
      );
      return String(r[0]?.t ?? '').includes("'uf'");
    },
    sql: [`ALTER TABLE estatisticas_diarias MODIFY pagina ENUM('citacao', 'parlamentar', 'tema', 'partido', 'uf') NOT NULL`],
  },
  {
    // Execução avulsa: origem própria e os filtros usados (parlamentares, temas, período).
    nome: 'execucoes: origem avulsa e filtros',
    aplicada: (db) => existeColuna(db, 'execucoes', 'filtros'),
    sql: [
      `ALTER TABLE execucoes MODIFY origem ENUM('manual', 'agendada', 'terminal', 'avulsa') NOT NULL,
         ADD COLUMN filtros JSON NULL AFTER dias`,
    ],
  },
  {
    // Projetos e votações: aberturas da página do projeto e da votação.
    nome: 'estatisticas_diarias: páginas de projeto e de votação',
    aplicada: async (db) => {
      const [r] = await db.query(
        `SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'estatisticas_diarias' AND COLUMN_NAME = 'pagina'`,
      );
      return String(r[0]?.t ?? '').includes("'votacao'");
    },
    sql: [`ALTER TABLE estatisticas_diarias MODIFY pagina ENUM('citacao', 'parlamentar', 'tema', 'partido', 'uf', 'projeto', 'votacao') NOT NULL`],
  },
  {
    nome: 'projetos.ia_* (temas sugeridos pela IA)',
    aplicada: (db) => existeColuna(db, 'projetos', 'classificado_em'),
    sql: [
      `ALTER TABLE projetos ADD COLUMN ia_temas JSON NULL AFTER na_pauta_em, ADD COLUMN ia_tema_novo JSON NULL AFTER ia_temas,
         ADD COLUMN ia_motivo VARCHAR(500) NULL AFTER ia_tema_novo, ADD COLUMN ia_motor VARCHAR(160) NULL AFTER ia_motivo,
         ADD COLUMN classificado_em DATETIME NULL AFTER ia_motor, ADD KEY classificado_em (classificado_em)`,
    ],
  },
  {
    nome: 'citacoes.projetos_conferidos_em',
    aplicada: (db) => existeColuna(db, 'citacoes', 'projetos_conferidos_em'),
    sql: ['ALTER TABLE citacoes ADD COLUMN projetos_conferidos_em DATETIME NULL AFTER decidido_em'],
  },
  {
    nome: 'uso_ia.projeto_id',
    aplicada: (db) => existeColuna(db, 'uso_ia', 'projeto_id'),
    sql: ['ALTER TABLE uso_ia ADD COLUMN projeto_id INT UNSIGNED NULL AFTER fala_id'],
  },
  {
    // Novidades no painel de projetos. Tudo o que já existe conta como visto (nada aparece como novo de uma vez).
    nome: 'novidades de projetos',
    aplicada: (db) => existeColuna(db, 'projetos', 'visto_em'),
    sql: [
      'ALTER TABLE votacoes ADD COLUMN criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER link_oficial',
      'ALTER TABLE projetos ADD COLUMN situacao_mudou_em DATETIME NULL AFTER na_pauta_em',
      'ALTER TABLE projetos ADD COLUMN visto_em DATETIME NULL AFTER situacao_mudou_em',
      'UPDATE votacoes SET criada_em = UTC_TIMESTAMP()',
      'UPDATE projetos SET visto_em = UTC_TIMESTAMP()',
    ],
  },
  {
    nome: 'parlamentares.mandato',
    aplicada: (db) => existeColuna(db, 'parlamentares', 'mandato'),
    sql: [
      'ALTER TABLE parlamentares ADD COLUMN mandato JSON NULL AFTER criado_em',
      'ALTER TABLE parlamentares ADD COLUMN mandato_em DATETIME NULL AFTER mandato',
    ],
  },
];

async function existeColuna(db, tabela, coluna) {
  const [r] = await db.query(
    'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
    [tabela, coluna],
  );
  return r.length > 0;
}

async function indiceUnico(db, tabela, indice) {
  const [r] = await db.query(
    `SELECT 1 FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? AND NON_UNIQUE = 0`,
    [tabela, indice],
  );
  return r.length > 0;
}

const sql = await readFile(new URL('../db/esquema.sql', import.meta.url), 'utf8');
const db = await conectar({ multipleStatements: true });
try {
  await db.query(sql);
  for (const a of ALTERACOES) {
    if (await a.aplicada(db)) continue;
    for (const comando of a.sql) await db.query(comando);
    console.log(`Alteração aplicada: ${a.nome}`);
  }
  const [tabelas] = await db.query('SHOW TABLES');
  console.log(`Esquema em dia. Tabelas: ${tabelas.map((t) => Object.values(t)[0]).join(', ')}`);
} finally {
  await db.end();
}
