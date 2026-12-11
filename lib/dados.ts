// Única porta de acesso aos dados (MySQL). As telas não falam com o banco direto.
import { createHash } from 'node:crypto';
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { cache } from 'react';
import { type Parametro, valorDe } from './parametros.mjs';

export type Status = 'pendente' | 'publicada' | 'descartada';
export const STATUS: Status[] = ['pendente', 'publicada', 'descartada'];

export type Citacao = {
  id: string;
  parlamentarId: string; // id oficial na Casa (vai na URL do filtro)
  parlamentar: string;
  partido: string;
  uf: string;
  casa: 'camara' | 'senado';
  data: string; // AAAA-MM-DDTHH:MM, horário de Brasília
  horaConhecida: boolean; // Senado só informa a data
  tipoDiscurso: string;
  temas: string[]; // slugs
  trecho: string;
  contexto: string;
  linkTranscricao: string | null; // texto oficial da fala
  linkDiario: string | null; // Diário da Casa (sai dias depois)
  linkSessao: string | null;
  linkVideo: string | null;
  segundoVideo: number | null; // onde a fala começa no vídeo
  linkTrechoVideo: string | null; // vídeo só da fala, cortado pela Câmara
  status: Status;
  publicadaEm: number; // quando foi aprovada (ms desde 1970); antes disso, quando entrou na fila
  motor: string | null; // quem escolheu o trecho (ex.: gemini/gemini-2.5-flash)
  motivo: string | null; // justificativa da IA
};

export type Tema = {
  slug: string;
  nome: string;
  tipo: 'tema' | 'projeto';
  ativo: boolean;
  palavrasChave: string[];
  descricao?: string;
  ementa?: string;
  link?: string;
};

export type Parlamentar = {
  id: number; // id oficial na Casa
  casa: 'camara' | 'senado';
  nome: string;
  partido: string;
  uf: string;
  ativo: boolean;
};

// Um pool só por processo; no `next dev` sobrevive ao recarregamento dos módulos.
const global = globalThis as typeof globalThis & { poolTribuna?: Pool };
function banco() {
  if (!global.poolTribuna) {
    const uri = process.env.DATABASE_URL;
    if (!uri) throw new Error('DATABASE_URL não definida. Veja .env.example.');
    global.poolTribuna = mysql.createPool({ uri, dateStrings: true, charset: 'utf8mb4', connectionLimit: 5 });
  }
  return global.poolTribuna;
}

const consultar = async <T,>(sql: string, valores: unknown[] = []) =>
  (await banco().query<RowDataPacket[]>(sql, valores))[0] as T[];
const executar = async (sql: string, valores: unknown[] = []) =>
  (await banco().execute<ResultSetHeader>(sql, valores as never[]))[0];

// O MySQL devolve JSON já convertido; outros servidores devolvem texto.
const json = <T,>(v: unknown, padrao: T): T => (v == null ? padrao : typeof v === 'string' ? JSON.parse(v) : (v as T));
const opcional = (v: string | null) => v || undefined;

const SELECT_CITACAO = `
  SELECT c.id, c.trecho, c.contexto, c.status, c.motor, c.motivo,
         DATE_FORMAT(f.data, '%Y-%m-%dT%H:%i') AS data, f.hora_conhecida AS horaConhecida, f.tipo AS tipoDiscurso,
         f.link_transcricao AS linkTranscricao, f.link_diario AS linkDiario,
         f.link_sessao AS linkSessao, f.link_video AS linkVideo, f.segundo_video AS segundoVideo,
         f.link_trecho_video AS linkTrechoVideo,
         UNIX_TIMESTAMP(COALESCE(c.decidido_em, c.criado_em)) * 1000 AS publicadaEm,
         CAST(p.id_oficial AS CHAR) AS parlamentarId, p.nome AS parlamentar,
         COALESCE(f.partido, p.partido) AS partido, COALESCE(f.uf, p.uf) AS uf, p.casa,
         (SELECT JSON_ARRAYAGG(t.slug) FROM citacao_temas ct JOIN temas t ON t.id = ct.tema_id
           WHERE ct.citacao_id = c.id) AS temas
    FROM citacoes c
    JOIN falas f ON f.id = c.fala_id
    JOIN parlamentares p ON p.id = f.parlamentar_id`;

const paraCitacao = (r: Record<string, unknown>) =>
  ({
    ...r,
    temas: json<string[]>(r.temas, []),
    horaConhecida: Boolean(r.horaConhecida),
    segundoVideo: r.segundoVideo == null ? null : Number(r.segundoVideo),
    publicadaEm: Number(r.publicadaEm),
  }) as Citacao;

// Feed público: só o que foi aprovado. `cache`: a moldura (temas em alta) e a página pedem os
// mesmos dados no mesmo pedido; a consulta roda uma vez só.
export const carregar = cache(async () => {
  const linhas = await consultar<Record<string, unknown>>(
    `${SELECT_CITACAO} WHERE c.status = 'publicada' ORDER BY f.data DESC`,
  );
  return { citacoes: linhas.map(paraCitacao), temas: await carregarTemas() };
});

export async function buscarPublicada(id: string) {
  const [linha] = await consultar<Record<string, unknown>>(
    `${SELECT_CITACAO} WHERE c.id = ? AND c.status = 'publicada'`, [id],
  );
  return linha ? paraCitacao(linha) : null;
}

// Painel: quantas citações aguardam decisão (contador na aba "Fila").
export async function contarPendentes() {
  const [linha] = await consultar<{ n: number }>(`SELECT COUNT(*) AS n FROM citacoes WHERE status = 'pendente'`);
  return Number(linha?.n ?? 0);
}

// Painel: uma página da fila de um status, com a contagem de cada status.
export async function carregarFila(status: Status, limite: number, deslocamento: number) {
  const contagens = await consultar<{ status: Status; n: number }>(
    'SELECT status, COUNT(*) AS n FROM citacoes GROUP BY status',
  );
  const contagem = Object.fromEntries(STATUS.map((s) => [s, 0])) as Record<Status, number>;
  for (const c of contagens) contagem[c.status] = Number(c.n);
  const linhas = await consultar<Record<string, unknown>>(
    `${SELECT_CITACAO} WHERE c.status = ? ORDER BY f.data DESC LIMIT ? OFFSET ?`,
    [status, limite, deslocamento],
  );
  return { citacoes: linhas.map(paraCitacao), contagem, temas: await carregarTemas() };
}

// "Publicar todas": o admin aprova o que viu. Se o robô trocou, criou ou apagou uma pendente
// entre a abertura da página e o clique, a assinatura muda e nada é publicado.
export async function assinaturaPendentes() {
  const linhas = await consultar<{ id: string; trecho: string; motivo: string | null }>(
    `SELECT id, trecho, motivo FROM citacoes WHERE status = 'pendente' ORDER BY id`,
  );
  const hash = createHash('sha256');
  for (const l of linhas) hash.update(`${l.id}\u0000${l.trecho}\u0000${l.motivo ?? ''}\u0001`);
  return { ids: linhas.map((l) => l.id), assinatura: hash.digest('hex').slice(0, 32) };
}

// Devolve quantas publicou, ou null se a fila mudou desde a assinatura.
export async function publicarPendentes(assinatura: string) {
  const atual = await assinaturaPendentes();
  if (!atual.ids.length) return 0;
  if (atual.assinatura !== assinatura) return null;
  const r = await executar(
    `UPDATE citacoes SET status = 'publicada', decidido_em = NOW()
      WHERE status = 'pendente' AND id IN (${atual.ids.map(() => '?').join(',')})`,
    atual.ids,
  );
  return r.affectedRows;
}

// Apaga de vez citações descartadas (uma, ou todas sem `id`). Os temas ligados saem junto (cascade).
// Não apaga a que já teve publicação em rede social (histórico). A fala continua marcada como
// analisada: o robô não traz a citação de volta, a não ser que alguém peça "Reanalisar".
export async function excluirDescartadas(id?: string) {
  const r = await executar(
    `DELETE FROM citacoes
      WHERE status = 'descartada' ${id ? 'AND id = ?' : ''}
        AND NOT EXISTS (SELECT 1 FROM publicacoes p WHERE p.citacao_id = citacoes.id)`,
    id ? [id] : [],
  );
  return r.affectedRows;
}

export async function mudarStatus(id: string, status: Status) {
  const r = await executar(
    `UPDATE citacoes SET status = ?, decidido_em = IF(? = 'pendente', NULL, NOW()) WHERE id = ?`,
    [status, status, id],
  );
  if (!r.affectedRows) throw new Error(`Citação ${id} não encontrada`);
}

const paraTema = (t: Record<string, unknown>): Tema => ({
  slug: t.slug as string,
  nome: t.nome as string,
  tipo: t.tipo as Tema['tipo'],
  ativo: Boolean(t.ativo),
  palavrasChave: json<string[]>(t.palavras_chave, []),
  descricao: opcional(t.descricao as string | null),
  ementa: opcional(t.ementa as string | null),
  link: opcional(t.link as string | null),
});

export async function carregarTemas(): Promise<Tema[]> {
  const linhas = await consultar<Record<string, unknown>>('SELECT * FROM temas ORDER BY id');
  return linhas.map(paraTema);
}

// Página pública do parlamentar: ele (mesmo desativado, o histórico fica) e as citações publicadas.
export async function buscarParlamentar(casa: Parlamentar['casa'], id: number) {
  const [p] = await consultar<Record<string, unknown>>(
    'SELECT id_oficial, casa, nome, partido, uf, ativo FROM parlamentares WHERE casa = ? AND id_oficial = ?',
    [casa, id],
  );
  if (!p) return null;
  const linhas = await consultar<Record<string, unknown>>(
    `${SELECT_CITACAO} WHERE c.status = 'publicada' AND p.casa = ? AND p.id_oficial = ? ORDER BY f.data DESC`,
    [casa, id],
  );
  const parlamentar: Parlamentar = {
    id: Number(p.id_oficial), casa: p.casa as Parlamentar['casa'], nome: p.nome as string,
    partido: p.partido as string, uf: p.uf as string, ativo: Boolean(p.ativo),
  };
  return { parlamentar, citacoes: linhas.map(paraCitacao) };
}

// Sitemap: citações publicadas com a data da última decisão (AAAA-MM-DD), quem falou e os temas.
export async function mapaDoSite() {
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT c.id, DATE_FORMAT(COALESCE(c.decidido_em, c.criado_em), '%Y-%m-%d') AS alterado,
            p.casa, CAST(p.id_oficial AS CHAR) AS parlamentarId, p.nome AS parlamentar,
            COALESCE(f.partido, p.partido) AS partido, COALESCE(f.uf, p.uf) AS uf,
            (SELECT JSON_ARRAYAGG(t.slug) FROM citacao_temas ct JOIN temas t ON t.id = ct.tema_id
              WHERE ct.citacao_id = c.id) AS temas
       FROM citacoes c
       JOIN falas f ON f.id = c.fala_id
       JOIN parlamentares p ON p.id = f.parlamentar_id
      WHERE c.status = 'publicada'
      ORDER BY alterado DESC`,
  );
  return linhas.map((r) => ({
    id: r.id as string,
    alterado: r.alterado as string,
    casa: r.casa as Citacao['casa'],
    parlamentarId: r.parlamentarId as string,
    parlamentar: r.parlamentar as string,
    partido: r.partido as string,
    uf: r.uf as string,
    temas: json<string[]>(r.temas, []),
  }));
}

// Página pública do tema: ele (mesmo desativado) e as citações publicadas sobre ele.
export async function buscarTema(slug: string) {
  const [t] = await consultar<Record<string, unknown>>('SELECT * FROM temas WHERE slug = ?', [slug]);
  if (!t) return null;
  const linhas = await consultar<Record<string, unknown>>(
    `${SELECT_CITACAO}
      WHERE c.status = 'publicada'
        AND EXISTS (SELECT 1 FROM citacao_temas ct JOIN temas t ON t.id = ct.tema_id
                     WHERE ct.citacao_id = c.id AND t.slug = ?)
      ORDER BY f.data DESC`,
    [slug],
  );
  return { tema: paraTema(t), citacoes: linhas.map(paraCitacao) };
}

// `original` vazio cria; preenchido edita (o slug não muda, as citações apontam para ele).
// Lança erro com code ER_DUP_ENTRY se o slug já existir.
export async function salvarTema(tema: Tema, original?: string) {
  const campos = [tema.nome, tema.tipo, tema.descricao ?? null, JSON.stringify(tema.palavrasChave),
    tema.ementa ?? null, tema.link ?? null];
  if (original) {
    const r = await executar(
      'UPDATE temas SET nome = ?, tipo = ?, descricao = ?, palavras_chave = ?, ementa = ?, link = ? WHERE slug = ?',
      [...campos, original],
    );
    if (!r.affectedRows) throw new Error(`Tema ${original} não encontrado`);
  } else {
    await executar(
      'INSERT INTO temas (nome, tipo, descricao, palavras_chave, ementa, link, slug, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [...campos, tema.slug, tema.ativo],
    );
  }
}

// Devolve o novo estado (true = ativo).
export async function alternarTema(slug: string) {
  await executar('UPDATE temas SET ativo = NOT ativo WHERE slug = ?', [slug]);
  const [t] = await consultar<{ ativo: number }>('SELECT ativo FROM temas WHERE slug = ?', [slug]);
  return Boolean(t?.ativo);
}

export async function carregarParlamentares(): Promise<Parlamentar[]> {
  const linhas = await consultar<Record<string, unknown>>(
    'SELECT id_oficial, casa, nome, partido, uf, ativo FROM parlamentares ORDER BY ativo DESC, nome',
  );
  return linhas.map((p) => ({
    id: Number(p.id_oficial),
    casa: p.casa as Parlamentar['casa'],
    nome: p.nome as string,
    partido: p.partido as string,
    uf: p.uf as string,
    ativo: Boolean(p.ativo),
  }));
}

export async function ativarParlamentar(p: Omit<Parlamentar, 'ativo'>) {
  await executar(
    `INSERT INTO parlamentares (casa, id_oficial, nome, partido, uf, ativo) VALUES (?, ?, ?, ?, ?, TRUE)
     ON DUPLICATE KEY UPDATE nome = VALUES(nome), partido = VALUES(partido), uf = VALUES(uf), ativo = TRUE`,
    [p.casa, p.id, p.nome, p.partido, p.uf],
  );
}

// Devolve o novo estado (true = ativo).
export async function alternarParlamentar(casa: Parlamentar['casa'], id: number) {
  await executar('UPDATE parlamentares SET ativo = NOT ativo WHERE casa = ? AND id_oficial = ?', [casa, id]);
  const [p] = await consultar<{ ativo: number }>(
    'SELECT ativo FROM parlamentares WHERE casa = ? AND id_oficial = ?', [casa, id],
  );
  return Boolean(p?.ativo);
}

export const nomeCasa = (c: Citacao['casa']) => (c === 'camara' ? 'Câmara' : 'Senado');
export const formatarData = (d: string) => d.slice(0, 10).split('-').reverse().join('/');

// "04/12/2026 às 12:32" quando se sabe a hora; só a data no Senado.
export const dataDaFala = (c: Pick<Citacao, 'data' | 'horaConhecida'>) =>
  c.horaConhecida ? `${formatarData(c.data)} às ${c.data.slice(11, 16)}` : formatarData(c.data);

// 4390 -> "1:13:10"; 610 -> "10:10"
export function minutagem(segundos: number) {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = String(segundos % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

// Link do vídeo já no ponto da fala (o YouTube aceita &t=).
export function linkNoPonto(c: Pick<Citacao, 'linkVideo' | 'segundoVideo'>) {
  if (!c.linkVideo) return null;
  if (c.segundoVideo == null) return c.linkVideo;
  const url = new URL(c.linkVideo);
  url.searchParams.set('t', `${c.segundoVideo}s`);
  return url.toString();
}

// ---------- Robô (coleta + seleção por IA) ----------
// A configuração e as execuções são gravadas por scripts/execucao.mjs; aqui o painel lê e ajusta.

export type ConfigRobo = {
  motor: string;
  modelos: Record<string, string>;
  agendamento: { ativo: boolean; intervaloHoras: number };
  dias: number;
  limite: number;
  paralelo: number;
};

export type Execucao = {
  id: number;
  origem: 'manual' | 'agendada' | 'terminal' | 'avulsa';
  motor: string;
  dias: number;
  // Só na execução avulsa (scripts/avulsa.mjs): parlamentares, temas e período, com nomes.
  filtros: { parlamentares: { id: number; nome: string }[]; temas: { slug: string; nome: string }[]; de: string; ate: string } | null;
  inicio: string;
  fim: string | null;
  status: 'rodando' | 'ok' | 'erro' | 'interrompida';
  falasLidas: number;
  falasNovas: number;
  analisadas: number;
  citacoesNovas: number;
  rejeitadas: number;
  erros: number;
  log: string;
};

export type TesteMotor = { ok: boolean; mensagem: string; motor: string; quando: string };

const lerChave = async <T,>(chave: string) => {
  const [linha] = await consultar<{ valor: unknown }>('SELECT valor FROM configuracoes WHERE chave = ?', [chave]);
  return linha ? json<T | null>(linha.valor, null) : null;
};
const gravarChave = (chave: string, valor: unknown) =>
  executar(
    'INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)',
    [chave, JSON.stringify(valor)],
  );

export async function carregarRobo(padrao: ConfigRobo) {
  const salvo = (await lerChave<Partial<ConfigRobo>>('robo')) ?? {};
  const config: ConfigRobo = {
    ...padrao,
    ...salvo,
    modelos: { ...padrao.modelos, ...(salvo.modelos ?? {}) },
    agendamento: { ...padrao.agendamento, ...(salvo.agendamento ?? {}) },
  };
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT id, origem, motor, dias, filtros, DATE_FORMAT(inicio, '%Y-%m-%dT%H:%i:%s') AS inicio,
            DATE_FORMAT(fim, '%Y-%m-%dT%H:%i:%s') AS fim, status,
            falas_lidas AS falasLidas, falas_novas AS falasNovas, analisadas, citacoes_novas AS citacoesNovas,
            rejeitadas, erros, COALESCE(log, '') AS log
       FROM execucoes ORDER BY id DESC LIMIT 15`,
  );
  const [trava] = await consultar<{ emUso: number | null }>(`SELECT IS_USED_LOCK('tribuna_execucao') AS emUso`);
  const [agenda] = await consultar<{ proxima: string | null }>(
    `SELECT DATE_FORMAT(DATE_ADD(MAX(inicio), INTERVAL ? HOUR), '%Y-%m-%dT%H:%i') AS proxima FROM execucoes`,
    [config.agendamento.intervaloHoras],
  );
  const [pendentes] = await consultar<{ n: number }>('SELECT COUNT(*) AS n FROM falas WHERE analisada_em IS NULL');
  const execucoes = linhas.map((r) => ({
    ...r,
    id: Number(r.id),
    dias: Number(r.dias),
    filtros: json<Execucao['filtros']>(r.filtros, null),
    falasLidas: Number(r.falasLidas),
    falasNovas: Number(r.falasNovas),
    analisadas: Number(r.analisadas),
    citacoesNovas: Number(r.citacoesNovas),
    rejeitadas: Number(r.rejeitadas),
    erros: Number(r.erros),
  })) as Execucao[];
  const rodando = trava?.emUso != null;
  return {
    config,
    // "rodando" sem trava em uso é de processo que morreu: mostra como interrompida.
    execucoes: execucoes.map((e) => (e.status === 'rodando' && !rodando ? { ...e, status: 'interrompida' as const } : e)),
    rodando,
    proxima: agenda?.proxima ?? null,
    semAnalise: Number(pendentes?.n ?? 0),
    teste: await lerChave<TesteMotor>('robo-teste'),
  };
}

export const salvarConfigRobo = (config: ConfigRobo) => gravarChave('robo', config);
export const guardarTesteMotor = (t: TesteMotor) => gravarChave('robo-teste', t);

// Configurações do site editáveis pelo admin (tabela `parametros`, regras em lib/parametros.mjs).
const SELECT_PARAMETRO = `SELECT chave, nome, descricao, tipo, valor, padrao, minimo, maximo, unidade FROM parametros`;

export async function carregarParametros() {
  return consultar<Parametro>(`${SELECT_PARAMETRO} ORDER BY ordem, nome`);
}

/** Valor já convertido no tipo; sem a linha (banco sem `npm run banco`) ou sem banco, o `padrao` dado. */
export async function lerParametro<T extends number | string | boolean>(chave: string, padrao: T): Promise<T> {
  try {
    const [p] = await consultar<Parametro>(`${SELECT_PARAMETRO} WHERE chave = ?`, [chave]);
    return p ? (valorDe(p) as T) : padrao;
  } catch (erro) {
    console.warn(`Configuração "${chave}" indisponível, usando o padrão:`, (erro as Error).message);
    return padrao;
  }
}

/** Grava valores já conferidos por `validarValor`. Só atualiza chaves que existem. */
export async function salvarParametros(valores: Record<string, string>) {
  for (const [chave, valor] of Object.entries(valores)) {
    await executar('UPDATE parametros SET valor = ? WHERE chave = ?', [valor, chave]);
  }
}

// Falas do período voltam para a seleção. Fica de fora quem já tem citação publicada ou descartada:
// o admin já decidiu e a seleção não mexeria nela. Devolve quantas voltaram.
export async function marcarParaReanalise(dias: number) {
  const r = await executar(
    `UPDATE falas f SET f.analisada_em = NULL
      WHERE f.data >= CURRENT_DATE - INTERVAL ? DAY
        AND f.analisada_em IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM citacoes c WHERE c.fala_id = f.id AND c.status <> 'pendente')`,
    [dias],
  );
  return r.affectedRows;
}

// ---------------------------------------------------------------------------------------------
// Estatísticas anônimas (tabela estatisticas_diarias). Regras de contagem em lib/estatisticas.mjs.

export type Evento = 'abertura' | 'compartilhamento' | 'previa';
export type PaginaContada = 'citacao' | 'parlamentar' | 'tema' | 'partido' | 'uf';

// Soma 1 ao total do dia. Uma linha por (dia, evento, página, alvo, canal); nunca um registro por visita.
export async function registrarEvento(e: { dia: string; evento: Evento; pagina: PaginaContada; alvo: string; canal: string }) {
  await executar(
    `INSERT INTO estatisticas_diarias (dia, evento, pagina, alvo, canal, total) VALUES (?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE total = total + 1`,
    [e.dia, e.evento, e.pagina, e.alvo, e.canal],
  );
}

// O que pode ser contado: citações publicadas e páginas de parlamentar/tema que existem (com citação
// publicada). Guardado 5 min em memória para não consultar o banco a cada evento.
let alvos: { quando: number; valor: Promise<Record<PaginaContada, Set<string>>> } | undefined;
export function alvosPublicados() {
  if (!alvos || Date.now() - alvos.quando > 5 * 60_000) {
    const valor = consultar<{ pagina: PaginaContada; alvo: string }>(
      `SELECT 'citacao' AS pagina, c.id AS alvo FROM citacoes c WHERE c.status = 'publicada'
       UNION SELECT 'parlamentar', CONCAT(p.casa, ':', p.id_oficial)
         FROM citacoes c JOIN falas f ON f.id = c.fala_id JOIN parlamentares p ON p.id = f.parlamentar_id
        WHERE c.status = 'publicada'
       UNION SELECT 'partido', COALESCE(f.partido, p.partido)
         FROM citacoes c JOIN falas f ON f.id = c.fala_id JOIN parlamentares p ON p.id = f.parlamentar_id
        WHERE c.status = 'publicada'
       UNION SELECT 'uf', COALESCE(f.uf, p.uf)
         FROM citacoes c JOIN falas f ON f.id = c.fala_id JOIN parlamentares p ON p.id = f.parlamentar_id
        WHERE c.status = 'publicada'
       UNION SELECT 'tema', t.slug
         FROM citacoes c JOIN citacao_temas ct ON ct.citacao_id = c.id JOIN temas t ON t.id = ct.tema_id
        WHERE c.status = 'publicada'`,
    ).then((linhas) => {
      const r: Record<PaginaContada, Set<string>> = { citacao: new Set(), parlamentar: new Set(), tema: new Set(), partido: new Set(), uf: new Set() };
      for (const l of linhas) r[l.pagina].add(l.alvo);
      return r;
    });
    valor.catch(() => { alvos = undefined; });
    alvos = { quando: Date.now(), valor };
  }
  return alvos.valor;
}

export type Painel = {
  totais: Record<Evento, { atual: number; anterior: number }>;
  serie: { dia: string; abertura: number; compartilhamento: number; previa: number }[];
  canais: Record<Evento, Record<string, number>>;
  citacoes: { id: string; total: number; trecho: string | null; parlamentar: string | null }[];
  parlamentares: { chave: string; total: number; nome: string | null; partido: string | null; uf: string | null }[];
  temas: { slug: string; total: number; nome: string | null }[];
  partidos: { chave: string; total: number }[];
  ufs: { chave: string; total: number }[];
};

const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Painel do admin: os `dias` até `hoje` (inclusive) e o mesmo número de dias antes, para a variação.
export async function painelEstatisticas(dias: number, hoje: string): Promise<Painel> {
  const inicio = somarDias(hoje, -(dias - 1));
  const antes = somarDias(inicio, -dias);
  const periodo = [inicio, hoje];

  // Partido ou UF: aberturas da página + das citações (pelo partido/UF da época da fala).
  const porGrupo = (pagina: 'partido' | 'uf') => consultar<{ chave: string; total: string }>(
    `SELECT x.chave, SUM(x.total) AS total
       FROM (
         SELECT e.alvo AS chave, e.total FROM estatisticas_diarias e
          WHERE e.evento = 'abertura' AND e.pagina = ? AND e.dia BETWEEN ? AND ?
         UNION ALL
         SELECT COALESCE(f.${pagina}, p.${pagina}), e.total FROM estatisticas_diarias e
           JOIN citacoes c ON c.id = e.alvo JOIN falas f ON f.id = c.fala_id
           JOIN parlamentares p ON p.id = f.parlamentar_id
          WHERE e.evento = 'abertura' AND e.pagina = 'citacao' AND e.dia BETWEEN ? AND ?
       ) x
      GROUP BY x.chave ORDER BY total DESC, x.chave LIMIT 10`,
    [pagina, ...periodo, ...periodo],
  );

  const [totais, serie, canais, citacoes, parlamentares, temas, partidos, ufs] = await Promise.all([
    consultar<{ evento: Evento; atual: string | null; anterior: string | null }>(
      `SELECT evento, SUM(CASE WHEN dia >= ? THEN total END) AS atual, SUM(CASE WHEN dia < ? THEN total END) AS anterior
         FROM estatisticas_diarias WHERE dia BETWEEN ? AND ? GROUP BY evento`,
      [inicio, inicio, antes, hoje],
    ),
    consultar<{ dia: string; evento: Evento; total: string }>(
      `SELECT DATE_FORMAT(dia, '%Y-%m-%d') AS dia, evento, SUM(total) AS total
         FROM estatisticas_diarias WHERE dia BETWEEN ? AND ? GROUP BY dia, evento`,
      periodo,
    ),
    consultar<{ evento: Evento; canal: string; total: string }>(
      `SELECT evento, canal, SUM(total) AS total FROM estatisticas_diarias
        WHERE dia BETWEEN ? AND ? GROUP BY evento, canal`,
      periodo,
    ),
    consultar<{ id: string; total: string; trecho: string | null; parlamentar: string | null }>(
      `SELECT e.alvo AS id, SUM(e.total) AS total, c.trecho, p.nome AS parlamentar
         FROM estatisticas_diarias e
         LEFT JOIN citacoes c ON c.id = e.alvo
         LEFT JOIN falas f ON f.id = c.fala_id
         LEFT JOIN parlamentares p ON p.id = f.parlamentar_id
        WHERE e.evento = 'abertura' AND e.pagina = 'citacao' AND e.dia BETWEEN ? AND ?
        GROUP BY e.alvo, c.trecho, p.nome ORDER BY total DESC, e.alvo LIMIT 10`,
      periodo,
    ),
    // Parlamentar: aberturas da página dele + das citações dele.
    consultar<{ chave: string; total: string; nome: string | null; partido: string | null; uf: string | null }>(
      `SELECT x.chave, SUM(x.total) AS total, p.nome, p.partido, p.uf
         FROM (
           SELECT e.alvo AS chave, e.total FROM estatisticas_diarias e
            WHERE e.evento = 'abertura' AND e.pagina = 'parlamentar' AND e.dia BETWEEN ? AND ?
           UNION ALL
           SELECT CONCAT(p.casa, ':', p.id_oficial), e.total FROM estatisticas_diarias e
             JOIN citacoes c ON c.id = e.alvo JOIN falas f ON f.id = c.fala_id
             JOIN parlamentares p ON p.id = f.parlamentar_id
            WHERE e.evento = 'abertura' AND e.pagina = 'citacao' AND e.dia BETWEEN ? AND ?
         ) x
         LEFT JOIN parlamentares p ON CONCAT(p.casa, ':', p.id_oficial) = x.chave
        GROUP BY x.chave, p.nome, p.partido, p.uf ORDER BY total DESC, x.chave LIMIT 10`,
      [...periodo, ...periodo],
    ),
    // Tema: aberturas da página do tema + das citações com o tema.
    consultar<{ slug: string; total: string; nome: string | null }>(
      `SELECT x.slug, SUM(x.total) AS total, t.nome
         FROM (
           SELECT e.alvo AS slug, e.total FROM estatisticas_diarias e
            WHERE e.evento = 'abertura' AND e.pagina = 'tema' AND e.dia BETWEEN ? AND ?
           UNION ALL
           SELECT t.slug, e.total FROM estatisticas_diarias e
             JOIN citacao_temas ct ON ct.citacao_id = e.alvo JOIN temas t ON t.id = ct.tema_id
            WHERE e.evento = 'abertura' AND e.pagina = 'citacao' AND e.dia BETWEEN ? AND ?
         ) x
         LEFT JOIN temas t ON t.slug = x.slug
        GROUP BY x.slug, t.nome ORDER BY total DESC, x.slug LIMIT 10`,
      [...periodo, ...periodo],
    ),
    porGrupo('partido'),
    porGrupo('uf'),
  ]);

  const vazio = () => ({ atual: 0, anterior: 0 });
  const t: Painel['totais'] = { abertura: vazio(), compartilhamento: vazio(), previa: vazio() };
  for (const l of totais) t[l.evento] = { atual: Number(l.atual ?? 0), anterior: Number(l.anterior ?? 0) };

  // Um ponto por dia, com zero nos dias sem dados.
  const porDia = new Map<string, Painel['serie'][number]>();
  for (let i = 0; i < dias; i++) {
    const dia = somarDias(inicio, i);
    porDia.set(dia, { dia, abertura: 0, compartilhamento: 0, previa: 0 });
  }
  for (const l of serie) {
    const ponto = porDia.get(l.dia);
    if (ponto) ponto[l.evento] = Number(l.total);
  }

  const c: Painel['canais'] = { abertura: {}, compartilhamento: {}, previa: {} };
  for (const l of canais) c[l.evento][l.canal] = Number(l.total);

  return {
    totais: t,
    serie: [...porDia.values()],
    canais: c,
    citacoes: citacoes.map((l) => ({ ...l, total: Number(l.total) })),
    parlamentares: parlamentares.map((l) => ({ ...l, total: Number(l.total) })),
    temas: temas.map((l) => ({ ...l, total: Number(l.total) })),
    partidos: partidos.map((l) => ({ ...l, total: Number(l.total) })),
    ufs: ufs.map((l) => ({ ...l, total: Number(l.total) })),
  };
}

// ---------- Custo da IA (tabelas uso_ia e precos_ia; regras em scripts/custo.mjs) ----------

export type CustoModelo = {
  motor: string;
  modelo: string;
  chamadas: number;
  entrada: number;
  saida: number; // saída + raciocínio
  custo: number;
  semPreco: number; // chamadas sem preço
  origens: string[]; // api, tabela, manual
  preco: { entrada: number; entradaCache: number; saida: number } | null; // manual, US$ por milhão
};

export type PainelCusto = {
  dias: number | null; // null = tudo
  inicio: string | null; // AAAA-MM-DD
  hoje: string;
  custo: number;
  chamadas: number;
  testes: number; // custo das chamadas de "Testar motor"
  entrada: number;
  entradaCache: number;
  saida: number;
  semPreco: number;
  publicadas: number; // citações publicadas das falas analisadas no período
  porDia: { dia: string; custo: number; chamadas: number }[];
  porModelo: CustoModelo[];
};

// O período vai até o fim de `hoje` (Brasília); criado_em é gravado em horário de Brasília.
export async function painelCusto(dias: number | null, hoje: string): Promise<PainelCusto> {
  const inicio = dias ? somarDias(hoje, -(dias - 1)) : null;
  const filtro = inicio ? 'u.criado_em >= ? AND u.criado_em < ?' : 'u.criado_em < ?';
  const valores = inicio ? [`${inicio} 00:00:00`, `${somarDias(hoje, 1)} 00:00:00`] : [`${somarDias(hoje, 1)} 00:00:00`];

  const [totais, porDia, porModelo, publicadas] = await Promise.all([
    consultar<Record<string, string | null>>(
      `SELECT COUNT(*) AS chamadas, SUM(u.custo_usd) AS custo, SUM(CASE WHEN u.teste THEN u.custo_usd END) AS testes,
              SUM(u.entrada) AS entrada, SUM(u.entrada_cache) AS entradaCache, SUM(u.saida + u.raciocinio) AS saida,
              SUM(u.custo_usd IS NULL) AS semPreco
         FROM uso_ia u WHERE ${filtro}`,
      valores,
    ),
    consultar<{ dia: string; custo: string | null; chamadas: number }>(
      `SELECT DATE_FORMAT(u.criado_em, '%Y-%m-%d') AS dia, SUM(u.custo_usd) AS custo, COUNT(*) AS chamadas
         FROM uso_ia u WHERE ${filtro} GROUP BY dia ORDER BY dia`,
      valores,
    ),
    consultar<Record<string, string | number | null>>(
      `SELECT u.motor, u.modelo, COUNT(*) AS chamadas, SUM(u.entrada) AS entrada, SUM(u.saida + u.raciocinio) AS saida,
              COALESCE(SUM(u.custo_usd), 0) AS custo, SUM(u.custo_usd IS NULL) AS semPreco,
              GROUP_CONCAT(DISTINCT CASE WHEN u.custo_usd IS NOT NULL THEN u.custo_origem END) AS origens,
              p.entrada AS pEntrada, p.entrada_cache AS pCache, p.saida AS pSaida
         FROM uso_ia u LEFT JOIN precos_ia p ON p.motor = u.motor AND p.modelo = u.modelo
        WHERE ${filtro}
        GROUP BY u.motor, u.modelo, p.entrada, p.entrada_cache, p.saida
        ORDER BY custo DESC, chamadas DESC`,
      valores,
    ),
    // Citações hoje publicadas das falas que a IA analisou no período (fora os testes).
    consultar<{ n: number }>(
      `SELECT COUNT(DISTINCT c.id) AS n FROM citacoes c
        WHERE c.status = 'publicada'
          AND c.fala_id IN (SELECT u.fala_id FROM uso_ia u WHERE NOT u.teste AND u.fala_id IS NOT NULL AND ${filtro})`,
      valores,
    ),
  ]);
  const t = totais[0] ?? {};
  return {
    dias,
    inicio,
    hoje,
    custo: Number(t.custo ?? 0),
    chamadas: Number(t.chamadas ?? 0),
    testes: Number(t.testes ?? 0),
    entrada: Number(t.entrada ?? 0),
    entradaCache: Number(t.entradaCache ?? 0),
    saida: Number(t.saida ?? 0),
    semPreco: Number(t.semPreco ?? 0),
    publicadas: Number(publicadas[0]?.n ?? 0),
    porDia: porDia.map((l) => ({ dia: l.dia, custo: Number(l.custo ?? 0), chamadas: Number(l.chamadas) })),
    porModelo: porModelo.map((l) => ({
      motor: String(l.motor),
      modelo: String(l.modelo),
      chamadas: Number(l.chamadas),
      entrada: Number(l.entrada),
      saida: Number(l.saida),
      custo: Number(l.custo),
      semPreco: Number(l.semPreco),
      origens: l.origens ? String(l.origens).split(',') : [],
      preco: l.pEntrada == null
        ? null
        : { entrada: Number(l.pEntrada), entradaCache: Number(l.pCache), saida: Number(l.pSaida) },
    })),
  };
}

// Custo de cada execução da lista (soma das chamadas dela).
export async function custoDasExecucoes(ids: number[]) {
  const mapa = new Map<number, { custo: number; chamadas: number; semPreco: number }>();
  if (!ids.length) return mapa;
  const linhas = await consultar<{ id: number; custo: string | null; chamadas: number; semPreco: string }>(
    `SELECT execucao_id AS id, SUM(custo_usd) AS custo, COUNT(*) AS chamadas, SUM(custo_usd IS NULL) AS semPreco
       FROM uso_ia WHERE execucao_id IN (${ids.map(() => '?').join(',')}) GROUP BY execucao_id`,
    ids,
  );
  for (const l of linhas) {
    mapa.set(Number(l.id), { custo: Number(l.custo ?? 0), chamadas: Number(l.chamadas), semPreco: Number(l.semPreco) });
  }
  return mapa;
}

// Preço do admin (US$ por milhão). Recalcula as chamadas sem preço e as já calculadas pelo preço
// manual daquele modelo; nunca as com custo da API ou do catálogo.
export async function salvarPrecoIa(motor: string, modelo: string, preco: { entrada: number; entradaCache: number; saida: number }) {
  await executar(
    `INSERT INTO precos_ia (motor, modelo, entrada, entrada_cache, saida) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE entrada = VALUES(entrada), entrada_cache = VALUES(entrada_cache), saida = VALUES(saida)`,
    [motor, modelo, preco.entrada, preco.entradaCache, preco.saida],
  );
  const porToken = { entrada: preco.entrada / 1e6, cache: preco.entradaCache / 1e6, saida: preco.saida / 1e6 };
  const r = await executar(
    `UPDATE uso_ia
        SET custo_usd = ((entrada - LEAST(entrada_cache, entrada)) * ? + LEAST(entrada_cache, entrada) * ? + (saida + raciocinio) * ?),
            custo_origem = 'manual', preco = ?
      WHERE motor = ? AND modelo = ? AND custo_origem IN ('sem_preco', 'manual')`,
    [porToken.entrada, porToken.cache, porToken.saida,
      JSON.stringify({ ...porToken, raciocinio: porToken.saida, faixas: [] }), motor, modelo],
  );
  return r.affectedRows;
}

// ---------- Reset geral (painel → Configurações) ----------
// Apaga o que o robô e o site produziram (falas, citações, fila, execuções, uso da IA, estatísticas).
// Ficam os cadastros (`parlamentares`, `temas`) e as configurações: `configuracoes`
// (robô), `parametros` (tela de configurações) e `precos_ia` (preços manuais da IA).
// Ordem: filhas antes das mães (as chaves estrangeiras ficam desligadas só nesta conexão).
export const TABELAS_RESET = [
  { tabela: 'estatisticas_diarias', rotulo: 'Estatísticas' },
  { tabela: 'publicacoes', rotulo: 'Publicações em redes' },
  { tabela: 'uso_ia', rotulo: 'Uso e custo da IA' },
  { tabela: 'citacao_temas', rotulo: 'Temas das citações' },
  { tabela: 'citacoes', rotulo: 'Citações (fila e publicadas)' },
  { tabela: 'falas', rotulo: 'Falas coletadas' },
  { tabela: 'execucoes', rotulo: 'Histórico do robô' },
] as const;

export async function contarParaReset() {
  const partes = TABELAS_RESET.map((t) => `SELECT '${t.tabela}' AS tabela, COUNT(*) AS n FROM ${t.tabela}`);
  const linhas = await consultar<{ tabela: string; n: number }>(partes.join(' UNION ALL '));
  const n = new Map(linhas.map((l) => [l.tabela, Number(l.n)]));
  return TABELAS_RESET.map((t) => ({ ...t, n: n.get(t.tabela) ?? 0 }));
}

/** Devolve 'ocupado' se o robô estiver rodando (mesma trava da execução); senão apaga e devolve 'ok'. */
export async function resetarBanco(): Promise<'ok' | 'ocupado'> {
  const con = await banco().getConnection();
  try {
    const [[{ ok }]] = await con.query<RowDataPacket[]>("SELECT GET_LOCK('tribuna_execucao', 0) AS ok");
    if (ok !== 1) return 'ocupado';
    try {
      await con.query('SET FOREIGN_KEY_CHECKS = 0');
      // TRUNCATE também zera os AUTO_INCREMENT: os ids recomeçam do 1.
      for (const { tabela } of TABELAS_RESET) await con.query(`TRUNCATE TABLE ${tabela}`);
    } finally {
      await con.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      await con.query("SELECT RELEASE_LOCK('tribuna_execucao')").catch(() => {});
    }
    return 'ok';
  } finally {
    con.release();
  }
}
