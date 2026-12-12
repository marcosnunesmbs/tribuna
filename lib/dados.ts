// Única porta de acesso aos dados (MySQL). As telas não falam com o banco direto.
import { createHash } from 'node:crypto';
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { cache } from 'react';
import { type Parametro, valorDe } from './parametros.mjs';
import { TIPOS_COM_VOTOS, guardaVotos, mencionaProjeto } from '@/scripts/votacoes.mjs';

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
  projetos: ProjetoDaCitacao[]; // projetos acompanhados de que o trecho trata (citacao_projetos)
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

export type ProjetoDaCitacao = { id: number; sigla: string; numero: number; ano: number; apelido: string | null };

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
           WHERE ct.citacao_id = c.id) AS temas,
         (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', pr.id, 'sigla', pr.sigla, 'numero', pr.numero, 'ano', pr.ano, 'apelido', pr.apelido))
            FROM citacao_projetos cp JOIN projetos pr ON pr.id = cp.projeto_id
           WHERE cp.citacao_id = c.id AND pr.acompanhar) AS projetos
    FROM citacoes c
    JOIN falas f ON f.id = c.fala_id
    JOIN parlamentares p ON p.id = f.parlamentar_id`;

const paraCitacao = (r: Record<string, unknown>) =>
  ({
    ...r,
    temas: json<string[]>(r.temas, []),
    projetos: json<ProjetoDaCitacao[]>(r.projetos, []),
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
  const acompanhados = await consultar<Record<string, unknown>>(
    'SELECT id, sigla, numero, ano, apelido FROM projetos WHERE acompanhar ORDER BY sigla, ano DESC, numero DESC');
  return {
    citacoes: linhas.map(paraCitacao), contagem, temas: await carregarTemas(),
    acompanhados: acompanhados.map((p): ProjetoDaCitacao => ({
      id: Number(p.id), sigla: String(p.sigla), numero: Number(p.numero), ano: Number(p.ano), apelido: (p.apelido as string) || null,
    })),
  };
}

/** Fila: o admin define os projetos da citação. Os que ficam mantêm a origem; os novos entram como 'admin'. */
export async function definirProjetosDaCitacao(citacaoId: string, projetoIds: number[]) {
  const ids = projetoIds.filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length) {
    await executar(`DELETE FROM citacao_projetos WHERE citacao_id = ? AND projeto_id NOT IN (${ids.map(() => '?').join(', ')})`, [citacaoId, ...ids]);
  } else {
    await executar('DELETE FROM citacao_projetos WHERE citacao_id = ?', [citacaoId]);
  }
  for (const id of ids) {
    await executar(
      `INSERT IGNORE INTO citacao_projetos (citacao_id, projeto_id, origem)
       SELECT ?, id, 'admin' FROM projetos WHERE id = ? AND acompanhar`, [citacaoId, id]);
  }
}

/** Publicadas que "Vincular citações publicadas" ainda não conferiu. */
export async function contarSemConferir() {
  const [r] = await consultar<{ n: number }>(
    "SELECT COUNT(*) AS n FROM citacoes WHERE status = 'publicada' AND projetos_conferidos_em IS NULL");
  return Number(r?.n ?? 0);
}

export type VinculoFeito = {
  citacao: string; projeto: number; parlamentar: string; data: string; trecho: string;
  sigla: string; numero: number; ano: number; apelido: string | null;
};

/** Os vínculos de uma execução que ainda existem, com o que o admin precisa para conferir. */
export async function detalharVinculos(vinculos: { citacao: string; projeto: number }[]): Promise<VinculoFeito[]> {
  if (!vinculos.length) return [];
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT cp.citacao_id AS citacao, cp.projeto_id AS projeto, pa.nome AS parlamentar, DATE_FORMAT(f.data, '%d/%m/%Y') AS data,
            c.trecho, pr.sigla, pr.numero, pr.ano, pr.apelido
       FROM citacao_projetos cp JOIN citacoes c ON c.id = cp.citacao_id JOIN falas f ON f.id = c.fala_id
       JOIN parlamentares pa ON pa.id = f.parlamentar_id JOIN projetos pr ON pr.id = cp.projeto_id
      WHERE (cp.citacao_id, cp.projeto_id) IN (${vinculos.map(() => '(?, ?)').join(', ')})
      ORDER BY f.data DESC`, vinculos.flatMap((v) => [v.citacao, v.projeto]));
  return linhas.map((r) => ({
    citacao: String(r.citacao), projeto: Number(r.projeto), parlamentar: String(r.parlamentar), data: String(r.data),
    trecho: String(r.trecho), sigla: String(r.sigla), numero: Number(r.numero), ano: Number(r.ano), apelido: (r.apelido as string) || null,
  }));
}

export async function removerVinculo(citacaoId: string, projetoId: number) {
  await executar('DELETE FROM citacao_projetos WHERE citacao_id = ? AND projeto_id = ?', [citacaoId, projetoId]);
}

/** Citações publicadas ligadas ao projeto (vínculo gravado), da mais recente para a mais antiga. */
export async function idsCitacoesDoProjeto(projetoId: number) {
  const linhas = await consultar<{ id: string }>(
    'SELECT citacao_id AS id FROM citacao_projetos WHERE projeto_id = ?', [projetoId]);
  return new Set(linhas.map((l) => l.id));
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

// ---------- Coleta de votações (aba Votações do painel do robô) ----------

export type ConfigVotacoes = { agendamento: { ativo: boolean } };
export const CONFIG_VOTACOES_PADRAO: ConfigVotacoes = { agendamento: { ativo: false } };
export type ColetaVotacoes = {
  id: number;
  origem: 'manual' | 'agendada' | 'terminal';
  rotina: 'votacoes' | 'pauta' | 'situacao';
  de: string | null;
  ate: string | null;
  inicio: string;
  fim: string | null;
  status: 'rodando' | 'ok' | 'erro' | 'interrompida';
  novas: number;
  votos: number;
  erros: number;
  log: string;
};

export async function carregarColetasVotacoes() {
  const salvo = (await lerChave<Partial<ConfigVotacoes>>('votacoes')) ?? {};
  const config: ConfigVotacoes = { agendamento: { ...CONFIG_VOTACOES_PADRAO.agendamento, ...(salvo.agendamento ?? {}) } };
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT id, origem, rotina, DATE_FORMAT(de, '%Y-%m-%d') AS de, DATE_FORMAT(ate, '%Y-%m-%d') AS ate,
            DATE_FORMAT(inicio, '%Y-%m-%dT%H:%i:%s') AS inicio, DATE_FORMAT(fim, '%Y-%m-%dT%H:%i:%s') AS fim,
            status, novas, votos, erros, COALESCE(log, '') AS log
       FROM coletas_votacoes ORDER BY id DESC LIMIT 20`,
  );
  const [trava] = await consultar<{ emUso: number | null }>(`SELECT IS_USED_LOCK('tribuna_votacoes') AS emUso`);
  const rodando = trava?.emUso != null;
  const coletas = linhas.map((r) => {
    const c = { ...r, id: Number(r.id), novas: Number(r.novas), votos: Number(r.votos), erros: Number(r.erros) } as ColetaVotacoes;
    // "rodando" sem trava em uso é de processo que morreu.
    return c.status === 'rodando' && !rodando ? { ...c, status: 'interrompida' as const } : c;
  });
  return { config, coletas, rodando };
}

export const salvarConfigVotacoes = (config: ConfigVotacoes) => gravarChave('votacoes', config);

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
export type PaginaContada = 'citacao' | 'parlamentar' | 'tema' | 'partido' | 'uf' | 'projeto' | 'votacao';

// Soma 1 ao total do dia. Uma linha por (dia, evento, página, alvo, canal); nunca um registro por visita.
export async function registrarEvento(e: { dia: string; evento: Evento; pagina: PaginaContada; alvo: string; canal: string }) {
  await executar(
    `INSERT INTO estatisticas_diarias (dia, evento, pagina, alvo, canal, total) VALUES (?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE total = total + 1`,
    [e.dia, e.evento, e.pagina, e.alvo, e.canal],
  );
}

// O que pode ser contado: citações publicadas, páginas de parlamentar/tema/partido/UF que existem (com citação
// publicada) e páginas de projeto acompanhado e das votações dele. Guardado 5 min em memória para não consultar o banco a cada evento.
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
        WHERE c.status = 'publicada'
       UNION SELECT 'projeto', CONCAT(LOWER(p.sigla), '-', p.numero, '-', p.ano) FROM projetos p WHERE p.acompanhar
       UNION SELECT 'votacao', CONCAT(v.casa, '-', v.id_oficial)
         FROM votacoes v JOIN projetos p ON p.id = v.projeto_id WHERE p.acompanhar`,
    ).then((linhas) => {
      const r: Record<PaginaContada, Set<string>> = {
        citacao: new Set(), parlamentar: new Set(), tema: new Set(), partido: new Set(), uf: new Set(), projeto: new Set(), votacao: new Set(),
      };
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
  // Projetos: aberturas da página do projeto + das votações dele. Votações: aberturas e compartilhamentos.
  projetos: { chave: string; total: number; sigla: string | null; numero: number | null; ano: number | null; apelido: string | null }[];
  votacoes: { chave: string; total: number; compartilhamentos: number; sigla: string | null; numero: number | null; ano: number | null;
    turno: number | null; aprovada: boolean | null }[];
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

  const [totais, serie, canais, citacoes, parlamentares, temas, partidos, ufs, projetos, votacoes] = await Promise.all([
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
    consultar<{ chave: string; total: string; sigla: string | null; numero: number | null; ano: number | null; apelido: string | null }>(
      `SELECT x.chave, SUM(x.total) AS total, p.sigla, p.numero, p.ano, p.apelido
         FROM (
           SELECT e.alvo AS chave, e.total FROM estatisticas_diarias e
            WHERE e.evento = 'abertura' AND e.pagina = 'projeto' AND e.dia BETWEEN ? AND ?
           UNION ALL
           SELECT CONCAT(LOWER(p.sigla), '-', p.numero, '-', p.ano), e.total FROM estatisticas_diarias e
             JOIN votacoes v ON CONCAT(v.casa, '-', v.id_oficial) = e.alvo JOIN projetos p ON p.id = v.projeto_id
            WHERE e.evento = 'abertura' AND e.pagina = 'votacao' AND e.dia BETWEEN ? AND ?
         ) x
         LEFT JOIN projetos p ON CONCAT(LOWER(p.sigla), '-', p.numero, '-', p.ano) = x.chave
        GROUP BY x.chave, p.sigla, p.numero, p.ano, p.apelido ORDER BY total DESC, x.chave LIMIT 10`,
      [...periodo, ...periodo],
    ),
    consultar<{ chave: string; total: string; compartilhamentos: string; sigla: string | null; numero: number | null; ano: number | null;
      turno: number | null; aprovada: number | null }>(
      `SELECT e.alvo AS chave, SUM(CASE WHEN e.evento = 'abertura' THEN e.total ELSE 0 END) AS total,
              SUM(CASE WHEN e.evento = 'compartilhamento' THEN e.total ELSE 0 END) AS compartilhamentos,
              p.sigla, p.numero, p.ano, v.turno, v.aprovada
         FROM estatisticas_diarias e
         LEFT JOIN votacoes v ON CONCAT(v.casa, '-', v.id_oficial) = e.alvo
         LEFT JOIN projetos p ON p.id = v.projeto_id
        WHERE e.pagina = 'votacao' AND e.evento IN ('abertura', 'compartilhamento') AND e.dia BETWEEN ? AND ?
        GROUP BY e.alvo, p.sigla, p.numero, p.ano, v.turno, v.aprovada ORDER BY SUM(e.total) DESC, e.alvo LIMIT 10`,
      periodo,
    ),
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
    projetos: projetos.map((l) => ({ ...l, total: Number(l.total) })),
    votacoes: votacoes.map((l) => ({ ...l, total: Number(l.total), compartilhamentos: Number(l.compartilhamentos),
      aprovada: l.aprovada == null ? null : Boolean(l.aprovada) })),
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
// Apaga o que o robô e o site produziram (falas, citações, fila, execuções, uso da IA, estatísticas,
// votações coletadas e resultados). Ficam os cadastros (`parlamentares`, `temas`, `projetos` com
// `projeto_temas`: acompanhar, apelido e resumo são do admin) e as configurações: `configuracoes`
// (robô), `parametros` (tela de configurações) e `precos_ia` (preços manuais da IA).
// Ordem: filhas antes das mães (as chaves estrangeiras ficam desligadas só nesta conexão).
export const TABELAS_RESET = [
  { tabela: 'resultados', rotulo: 'Resultados de votação (fila e publicados)' },
  { tabela: 'orientacoes', rotulo: 'Orientações de bancada' },
  { tabela: 'votos', rotulo: 'Votos dos parlamentares' },
  { tabela: 'votacoes', rotulo: 'Votações coletadas' },
  { tabela: 'coletas_votacoes', rotulo: 'Histórico da coleta de votações' },
  { tabela: 'estatisticas_diarias', rotulo: 'Estatísticas' },
  { tabela: 'publicacoes', rotulo: 'Publicações em redes' },
  { tabela: 'uso_ia', rotulo: 'Uso e custo da IA' },
  { tabela: 'citacao_temas', rotulo: 'Temas das citações' },
  { tabela: 'citacao_projetos', rotulo: 'Projetos das citações' },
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

/**
 * Devolve 'ocupado' se o robô ou a coleta de votações estiver rodando (as mesmas travas delas);
 * senão apaga e devolve 'ok'.
 */
export async function resetarBanco(): Promise<'ok' | 'ocupado'> {
  const con = await banco().getConnection();
  try {
    const [[{ ok }]] = await con.query<RowDataPacket[]>("SELECT GET_LOCK('tribuna_execucao', 0) AS ok");
    if (ok !== 1) return 'ocupado';
    const [[{ ok: okVotacoes }]] = await con.query<RowDataPacket[]>("SELECT GET_LOCK('tribuna_votacoes', 0) AS ok");
    if (okVotacoes !== 1) {
      await con.query("SELECT RELEASE_LOCK('tribuna_execucao')").catch(() => {});
      return 'ocupado';
    }
    try {
      await con.query('SET FOREIGN_KEY_CHECKS = 0');
      // TRUNCATE também zera os AUTO_INCREMENT: os ids recomeçam do 1.
      for (const { tabela } of TABELAS_RESET) await con.query(`TRUNCATE TABLE ${tabela}`);
    } finally {
      await con.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      await con.query("SELECT RELEASE_LOCK('tribuna_votacoes')").catch(() => {});
      await con.query("SELECT RELEASE_LOCK('tribuna_execucao')").catch(() => {});
    }
    return 'ok';
  } finally {
    con.release();
  }
}

// ---------- Projetos e resultados (painel /admin/projetos) ----------

export type TipoVotacao = 'principal' | 'destaque' | 'procedimento' | 'redacao_final' | 'a_classificar';
export const TIPOS_VOTACAO: Record<TipoVotacao, string> = {
  principal: 'Principal',
  destaque: 'Destaque ou emenda',
  procedimento: 'Procedimento',
  redacao_final: 'Redação final',
  a_classificar: 'A classificar',
};

export type ProjetoAdmin = {
  id: number; sigla: string; numero: number; ano: number; apelido: string | null; acompanhar: boolean;
  votacoes: number; revisar: number; ultima: string | null; naPautaHoje: boolean;
  situacaoCamara: string | null; situacaoSenado: string | null; temaSugerido: boolean; classificado: boolean;
  /** Desde a última vez que o admin abriu o projeto: nunca aberto, votações novas, situação mudou. */
  novidade: { nunca: boolean; votacoes: number; situacao: boolean };
};

export type FiltroProjetos = 'acompanhados' | 'descobertos' | 'novidades' | 'revisar' | 'pauta';

// Novidade = projeto nunca aberto no painel, votação coletada depois da última visita ou situação que mudou.
// Todas as datas comparadas aqui são UTC (gravadas com UTC_TIMESTAMP).
const SQL_VOTACOES_NOVAS = 'SUM(p.visto_em IS NOT NULL AND v.criada_em > p.visto_em)';
const SQL_SITUACAO_NOVA = '(p.visto_em IS NOT NULL AND p.situacao_mudou_em > p.visto_em)';

/** Projetos descobertos pela coleta, com o número de votações. `q`: "PL 6155", "6155/2026" ou parte do apelido. */
export async function carregarProjetosAdmin(filtro: FiltroProjetos, q = '') {
  const onde: string[] = [];
  const valores: unknown[] = [];
  if (filtro === 'acompanhados') onde.push('p.acompanhar');
  if (filtro === 'descobertos') onde.push('NOT p.acompanhar');
  if (filtro === 'pauta') onde.push('p.na_pauta_em = ?'), valores.push(diaHoje());
  const busca = q.trim().match(/^([a-z]{2,4})?\s*(\d+)(?:\s*\/\s*(\d{4}))?$/i);
  if (busca) {
    if (busca[1]) onde.push('p.sigla = ?'), valores.push(busca[1].toUpperCase());
    onde.push('p.numero = ?'), valores.push(Number(busca[2]));
    if (busca[3]) onde.push('p.ano = ?'), valores.push(Number(busca[3]));
  } else if (q.trim()) {
    onde.push('(p.apelido LIKE ? OR p.ementa LIKE ?)'), valores.push(`%${q.trim()}%`, `%${q.trim()}%`);
  }
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT p.id, p.sigla, p.numero, p.ano, p.apelido, p.acompanhar, p.situacao_camara, p.situacao_senado,
            DATE_FORMAT(p.na_pauta_em, '%Y-%m-%d') AS pauta, p.ia_tema_novo IS NOT NULL AS temaSugerido,
            p.classificado_em IS NOT NULL AS classificado,
            COUNT(v.id) AS votacoes, COALESCE(SUM(v.revisar), 0) AS revisar,
            DATE_FORMAT(MAX(v.data_hora), '%Y-%m-%dT%H:%i') AS ultima,
            p.visto_em IS NULL AS nunca, COALESCE(${SQL_VOTACOES_NOVAS}, 0) AS votacoesNovas,
            COALESCE(${SQL_SITUACAO_NOVA}, 0) AS situacaoNova
       FROM projetos p LEFT JOIN votacoes v ON v.projeto_id = p.id
      ${onde.length ? `WHERE ${onde.join(' AND ')}` : ''}
      GROUP BY p.id
      ${filtro === 'revisar' ? 'HAVING revisar > 0' : ''}
      ${filtro === 'novidades' ? 'HAVING nunca OR votacoesNovas > 0 OR situacaoNova' : ''}
      ORDER BY p.acompanhar DESC, ultima IS NULL, ultima DESC, p.id DESC
      LIMIT 200`,
    valores,
  );
  const hoje = diaHoje();
  return linhas.map((r): ProjetoAdmin => ({
    id: Number(r.id), sigla: String(r.sigla), numero: Number(r.numero), ano: Number(r.ano),
    apelido: (r.apelido as string) ?? null, acompanhar: Boolean(r.acompanhar),
    votacoes: Number(r.votacoes), revisar: Number(r.revisar), ultima: (r.ultima as string) ?? null,
    naPautaHoje: r.pauta === hoje, situacaoCamara: (r.situacao_camara as string) ?? null, situacaoSenado: (r.situacao_senado as string) ?? null,
    temaSugerido: Boolean(Number(r.temaSugerido)), classificado: Boolean(Number(r.classificado)),
    novidade: { nunca: Boolean(Number(r.nunca)), votacoes: Number(r.votacoesNovas), situacao: Boolean(Number(r.situacaoNova)) },
  }));
}

/** Quantos projetos têm novidade (número na aba do painel). */
export async function contarNovidadesProjetos() {
  const [r] = await consultar<{ n: number }>(
    `SELECT COUNT(*) AS n FROM (
       SELECT p.id FROM projetos p LEFT JOIN votacoes v ON v.projeto_id = p.id GROUP BY p.id
       HAVING MAX(p.visto_em IS NULL) OR COALESCE(${SQL_VOTACOES_NOVAS}, 0) > 0 OR MAX(${SQL_SITUACAO_NOVA})) x`);
  return Number(r?.n ?? 0);
}

/** O admin abriu o projeto: o que havia até agora deixa de ser novidade. */
export async function marcarProjetoVisto(id: number) {
  await executar('UPDATE projetos SET visto_em = UTC_TIMESTAMP() WHERE id = ?', [id]);
}

const diaHoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export type VotacaoAdmin = {
  id: number; casa: 'camara' | 'senado'; idOficial: string; dataHora: string; descricao: string; tipo: TipoVotacao;
  tipoPeloAdmin: boolean; revisar: boolean; turno: number | null; nominal: boolean; aprovada: boolean | null;
  sim: number; nao: number; abstencao: number; resultado: 'pendente' | 'publicada' | 'descartada' | null;
  nova: boolean; // coletada depois da última visita do admin ao projeto
};

export async function carregarProjetoAdmin(id: number) {
  const [p] = await consultar<Record<string, unknown>>(
    `SELECT id, sigla, numero, ano, apelido, ementa, resumo, autoria, casa_origem AS casaOrigem, acompanhar,
            situacao_camara AS situacaoCamara, situacao_senado AS situacaoSenado, id_camara AS idCamara, id_senado AS idSenado,
            ia_temas, ia_tema_novo, ia_motivo, ia_motor, DATE_FORMAT(classificado_em, '%Y-%m-%dT%H:%i') AS classificadoEm,
            visto_em IS NOT NULL AND situacao_mudou_em > visto_em AS situacaoNova
       FROM projetos WHERE id = ?`, [id]);
  if (!p) return null;
  const temas = await consultar<{ tema_slug: string }>('SELECT tema_slug FROM projeto_temas WHERE projeto_id = ?', [id]);
  const votacoes = await consultar<Record<string, unknown>>(
    `SELECT v.id, v.casa, v.id_oficial, DATE_FORMAT(v.data_hora, '%Y-%m-%dT%H:%i') AS dataHora, v.descricao, v.tipo,
            v.tipo_pelo_admin, v.revisar, v.turno, v.nominal, v.aprovada, v.sim, v.nao, v.abstencao, r.status AS resultado,
            p.visto_em IS NOT NULL AND v.criada_em > p.visto_em AS nova
       FROM votacoes v JOIN projetos p ON p.id = v.projeto_id LEFT JOIN resultados r ON r.votacao_id = v.id
      WHERE v.projeto_id = ? ORDER BY v.data_hora DESC, v.id DESC`, [id]);
  return {
    projeto: {
      id: Number(p.id), sigla: String(p.sigla), numero: Number(p.numero), ano: Number(p.ano),
      apelido: (p.apelido as string) ?? '', ementa: (p.ementa as string) ?? '', resumo: (p.resumo as string) ?? '',
      autoria: (p.autoria as string) ?? '', casaOrigem: (p.casaOrigem as string) ?? null, acompanhar: Boolean(p.acompanhar),
      situacaoCamara: (p.situacaoCamara as string) ?? null, situacaoSenado: (p.situacaoSenado as string) ?? null,
      idCamara: p.idCamara == null ? null : Number(p.idCamara), idSenado: p.idSenado == null ? null : Number(p.idSenado),
      situacaoNova: Boolean(Number(p.situacaoNova)),
    },
    temas: temas.map((t) => t.tema_slug),
    ia: p.classificadoEm ? {
      temas: json<string[]>(p.ia_temas, []), temaNovo: json<TemaNovoSugerido | null>(p.ia_tema_novo, null),
      motivo: (p.ia_motivo as string) ?? '', motor: (p.ia_motor as string) ?? '', em: String(p.classificadoEm),
    } : null,
    votacoes: votacoes.map((v): VotacaoAdmin => ({
      id: Number(v.id), casa: v.casa as VotacaoAdmin['casa'], idOficial: String(v.id_oficial), dataHora: String(v.dataHora),
      descricao: String(v.descricao), tipo: v.tipo as TipoVotacao, tipoPeloAdmin: Boolean(v.tipo_pelo_admin),
      revisar: Boolean(v.revisar), turno: v.turno == null ? null : Number(v.turno), nominal: Boolean(v.nominal),
      aprovada: v.aprovada == null ? null : Boolean(v.aprovada), sim: Number(v.sim), nao: Number(v.nao),
      abstencao: Number(v.abstencao), resultado: (v.resultado as VotacaoAdmin['resultado']) ?? null,
      nova: Boolean(Number(v.nova)),
    })),
  };
}

/**
 * Resultado pendente para cada votação principal com resultado do projeto, se ele é acompanhado e ela
 * ainda não tem resultado (nunca recria um descartado). Título sem IA, como na coleta.
 */
async function criarResultadosDoProjeto(projetoId: number) {
  const { tituloResultado } = await import('@/scripts/votacoes.mjs');
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT v.id, v.casa, v.aprovada, v.turno, p.sigla, p.numero, p.ano, p.apelido
       FROM votacoes v JOIN projetos p ON p.id = v.projeto_id
      WHERE p.id = ? AND p.acompanhar AND v.tipo = 'principal' AND v.aprovada IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM resultados r WHERE r.votacao_id = v.id)`, [projetoId]);
  for (const v of linhas) {
    const titulo = tituloResultado({
      casa: v.casa as 'camara' | 'senado', aprovada: Boolean(v.aprovada), sigla: String(v.sigla), numero: Number(v.numero),
      ano: Number(v.ano), apelido: (v.apelido as string) || null, turno: v.turno == null ? null : Number(v.turno),
    });
    await executar('INSERT IGNORE INTO resultados (votacao_id, titulo) VALUES (?, ?)', [v.id, titulo]);
  }
  return linhas.length;
}

export type TemaNovoSugerido = { nome: string; slug: string; descricao: string; palavrasChave: string[] };

/**
 * Salva o projeto. `temaNovo` (sugestão da IA, como o admin deixou): `null` recusa a sugestão; com o projeto
 * acompanhado, cria o tema ativo (ou usa o que já tiver o mesmo slug) e liga ao projeto; sem acompanhar, só guarda
 * a edição. `undefined`: não havia sugestão. Devolve o slug do tema criado, se criou.
 */
export async function salvarProjeto(id: number, d: {
  acompanhar: boolean; apelido: string; resumo: string; temas: string[]; temaNovo?: TemaNovoSugerido | null;
}) {
  await executar('UPDATE projetos SET acompanhar = ?, apelido = ?, resumo = ? WHERE id = ?',
    [d.acompanhar, d.apelido || null, d.resumo || null, id]);
  const temas = [...d.temas];
  let criado: string | null = null;
  if (d.temaNovo === null) await executar('UPDATE projetos SET ia_tema_novo = NULL WHERE id = ?', [id]);
  else if (d.temaNovo && !d.acompanhar) {
    await executar('UPDATE projetos SET ia_tema_novo = ? WHERE id = ?', [JSON.stringify(d.temaNovo), id]);
  } else if (d.temaNovo) {
    const t = d.temaNovo;
    const [existe] = await consultar<{ ativo: number }>('SELECT ativo FROM temas WHERE slug = ?', [t.slug]);
    if (!existe) {
      await executar(
        "INSERT INTO temas (slug, nome, tipo, descricao, palavras_chave, ativo) VALUES (?, ?, 'tema', ?, ?, TRUE)",
        [t.slug, t.nome, t.descricao || null, JSON.stringify(t.palavrasChave)]);
      criado = t.slug;
    }
    temas.push(t.slug);
    await executar('UPDATE projetos SET ia_tema_novo = NULL WHERE id = ?', [id]);
  }
  await executar('DELETE FROM projeto_temas WHERE projeto_id = ?', [id]);
  const ativos = new Set((await consultar<{ slug: string }>('SELECT slug FROM temas WHERE ativo')).map((t) => t.slug));
  for (const slug of new Set(temas.filter((s) => ativos.has(s)))) {
    await executar('INSERT IGNORE INTO projeto_temas (projeto_id, tema_slug) VALUES (?, ?)', [id, slug]);
  }
  await criarResultadosDoProjeto(id);
  if (d.acompanhar) await ligarCitacoesPorTexto(id);
  return { criado };
}

/**
 * Liga ao projeto as citações (pendentes e publicadas) que citam o número ou o apelido dele no trecho ou no
 * parágrafo. Só acrescenta (origem 'texto'); nunca tira um vínculo. Devolve quantas ligou.
 */
export async function ligarCitacoesPorTexto(projetoId: number) {
  const [p] = await consultar<{ sigla: string; numero: number; ano: number; apelido: string | null }>(
    'SELECT sigla, numero, ano, apelido FROM projetos WHERE id = ?', [projetoId]);
  if (!p) return 0;
  const ref = { sigla: p.sigla, numero: Number(p.numero), ano: Number(p.ano), apelido: p.apelido };
  const citacoes = await consultar<{ id: string; trecho: string; contexto: string }>(
    `SELECT id, trecho, contexto FROM citacoes WHERE status <> 'descartada'
        AND id NOT IN (SELECT citacao_id FROM citacao_projetos WHERE projeto_id = ?)`, [projetoId]);
  let n = 0;
  for (const c of citacoes.filter((x) => mencionaProjeto(`${x.trecho}
${x.contexto}`, ref))) {
    await executar("INSERT IGNORE INTO citacao_projetos (citacao_id, projeto_id, origem) VALUES (?, ?, 'texto')", [c.id, projetoId]);
    n++;
  }
  return n;
}

/**
 * O admin corrige o tipo: vale sobre a regra e a coleta não desfaz. Tipo sem votos apaga os votos e orientações
 * guardados; `buscarVotos` diz se falta buscar na Casa os de uma nominal que passou a guardá-los.
 */
export async function corrigirTipoVotacao(votacaoId: number, tipo: TipoVotacao) {
  await executar('UPDATE votacoes SET tipo = ?, tipo_pelo_admin = TRUE, revisar = FALSE WHERE id = ?', [tipo, votacaoId]);
  if (!guardaVotos(tipo)) {
    await executar('DELETE FROM votos WHERE votacao_id = ?', [votacaoId]);
    await executar('DELETE FROM orientacoes WHERE votacao_id = ?', [votacaoId]);
  }
  const [v] = await consultar<{ projeto_id: number | null; nominal: number; votos: number }>(
    'SELECT projeto_id, nominal, (SELECT COUNT(*) FROM votos WHERE votacao_id = ?) AS votos FROM votacoes WHERE id = ?',
    [votacaoId, votacaoId]);
  if (v?.projeto_id) await criarResultadosDoProjeto(v.projeto_id);
  return { projetoId: v?.projeto_id ?? null, buscarVotos: Boolean(v && guardaVotos(tipo) && v.nominal && Number(v.votos) === 0) };
}

export type StatusResultado = 'pendente' | 'publicada' | 'descartada';
export type ResultadoAdmin = {
  id: number; status: StatusResultado; titulo: string; votacaoId: number; casa: 'camara' | 'senado'; dataHora: string;
  descricao: string; aprovada: boolean | null; sim: number; nao: number; abstencao: number; quorum: number | null;
  projetoId: number; sigla: string; numero: number; ano: number; apelido: string | null;
};

export async function carregarResultadosAdmin(status: StatusResultado) {
  const linhas = await consultar<Record<string, unknown>>(
    `SELECT r.id, r.status, r.titulo, v.id AS votacaoId, v.casa, DATE_FORMAT(v.data_hora, '%Y-%m-%dT%H:%i') AS dataHora,
            v.descricao, v.aprovada, v.sim, v.nao, v.abstencao, v.quorum,
            p.id AS projetoId, p.sigla, p.numero, p.ano, p.apelido
       FROM resultados r JOIN votacoes v ON v.id = r.votacao_id JOIN projetos p ON p.id = v.projeto_id
      WHERE r.status = ? ORDER BY v.data_hora DESC LIMIT 100`, [status]);
  const contagens = await consultar<{ status: StatusResultado; n: number }>('SELECT status, COUNT(*) AS n FROM resultados GROUP BY status');
  return {
    resultados: linhas.map((r): ResultadoAdmin => ({
      id: Number(r.id), status: r.status as StatusResultado, titulo: String(r.titulo), votacaoId: Number(r.votacaoId),
      casa: r.casa as ResultadoAdmin['casa'], dataHora: String(r.dataHora), descricao: String(r.descricao),
      aprovada: r.aprovada == null ? null : Boolean(r.aprovada), sim: Number(r.sim), nao: Number(r.nao),
      abstencao: Number(r.abstencao), quorum: r.quorum == null ? null : Number(r.quorum), projetoId: Number(r.projetoId),
      sigla: String(r.sigla), numero: Number(r.numero), ano: Number(r.ano), apelido: (r.apelido as string) ?? null,
    })),
    contagem: Object.fromEntries(contagens.map((c) => [c.status, Number(c.n)])) as Partial<Record<StatusResultado, number>>,
  };
}

export async function contarResultadosPendentes() {
  const [linha] = await consultar<{ n: number }>(`SELECT COUNT(*) AS n FROM resultados WHERE status = 'pendente'`);
  return Number(linha?.n ?? 0);
}

/** Publicar, descartar, voltar para pendente (retirar do feed) ou só trocar o título. Placar nunca muda aqui. */
export async function decidirResultado(id: number, status: StatusResultado, titulo?: string) {
  const t = titulo?.trim();
  await executar(
    `UPDATE resultados SET status = ?, titulo = COALESCE(?, titulo),
            publicado_em = CASE WHEN ? = 'publicada' THEN COALESCE(publicado_em, NOW()) ELSE NULL END
      WHERE id = ?`,
    [status, t ? t.slice(0, 300) : null, status, id],
  );
}

// ---------- Projetos e votações (páginas públicas) ----------

export type Casa = 'camara' | 'senado';
export type VotoNormalizado = 'sim' | 'nao' | 'abstencao' | 'obstrucao' | 'ausente' | 'outro';

export type VotacaoPublica = {
  id: number; casa: Casa; idOficial: string; dataHora: string; descricao: string; tipo: TipoVotacao; turno: number | null;
  nominal: boolean; secreta: boolean; aprovada: boolean | null; sim: number; nao: number; abstencao: number;
  obstrucao: number; outros: number; ausentes: number; quorum: number | null; linkOficial: string | null;
  comVotos: boolean; // nominal de tipo que guarda o voto de cada um (TIPOS_COM_VOTOS): tem explorador
};

export type ProjetoPublico = {
  id: number; sigla: string; numero: number; ano: number; apelido: string | null; ementa: string | null;
  resumo: string | null; autoria: string | null; casaOrigem: Casa | null; situacaoCamara: string | null;
  situacaoSenado: string | null; urlTeor: string | null; apresentadoEm: string | null; idCamara: number | null;
  idSenado: number | null; naPautaHoje: boolean; temas: string[];
};

const COM_VOTOS_SQL = TIPOS_COM_VOTOS.map((t) => `'${t}'`).join(', ');

const SELECT_VOTACAO = `
  SELECT v.id, v.casa, v.id_oficial AS idOficial, DATE_FORMAT(v.data_hora, '%Y-%m-%dT%H:%i') AS dataHora, v.descricao,
         v.tipo, v.turno, v.nominal, v.secreta, v.aprovada, v.sim, v.nao, v.abstencao, v.obstrucao, v.outros, v.ausentes,
         v.quorum, v.link_oficial AS linkOficial, v.projeto_id AS projetoId,
         (v.nominal AND v.tipo IN (${COM_VOTOS_SQL})) AS comVotos
    FROM votacoes v`;

const paraVotacao = (r: Record<string, unknown>): VotacaoPublica => ({
  id: Number(r.id), casa: r.casa as Casa, idOficial: String(r.idOficial), dataHora: String(r.dataHora),
  descricao: String(r.descricao), tipo: r.tipo as TipoVotacao, turno: r.turno == null ? null : Number(r.turno),
  nominal: Boolean(r.nominal), secreta: Boolean(r.secreta), aprovada: r.aprovada == null ? null : Boolean(r.aprovada),
  sim: Number(r.sim), nao: Number(r.nao), abstencao: Number(r.abstencao), obstrucao: Number(r.obstrucao),
  outros: Number(r.outros), ausentes: Number(r.ausentes), quorum: r.quorum == null ? null : Number(r.quorum),
  linkOficial: (r.linkOficial as string) ?? null, comVotos: Boolean(Number(r.comVotos)),
});

const SELECT_PROJETO = `
  SELECT p.id, p.sigla, p.numero, p.ano, p.apelido, p.ementa, p.resumo, p.autoria, p.casa_origem AS casaOrigem,
         p.situacao_camara AS situacaoCamara, p.situacao_senado AS situacaoSenado, p.url_teor AS urlTeor,
         DATE_FORMAT(p.apresentado_em, '%Y-%m-%d') AS apresentadoEm, p.id_camara AS idCamara, p.id_senado AS idSenado,
         DATE_FORMAT(p.na_pauta_em, '%Y-%m-%d') AS pauta,
         (SELECT JSON_ARRAYAGG(pt.tema_slug) FROM projeto_temas pt WHERE pt.projeto_id = p.id) AS temas
    FROM projetos p`;

const paraProjeto = (r: Record<string, unknown>): ProjetoPublico => ({
  id: Number(r.id), sigla: String(r.sigla), numero: Number(r.numero), ano: Number(r.ano),
  apelido: (r.apelido as string) || null, ementa: (r.ementa as string) || null, resumo: (r.resumo as string) || null,
  autoria: (r.autoria as string) || null, casaOrigem: (r.casaOrigem as Casa) ?? null,
  situacaoCamara: (r.situacaoCamara as string) || null, situacaoSenado: (r.situacaoSenado as string) || null,
  urlTeor: (r.urlTeor as string) || null, apresentadoEm: (r.apresentadoEm as string) || null,
  idCamara: r.idCamara == null ? null : Number(r.idCamara), idSenado: r.idSenado == null ? null : Number(r.idSenado),
  naPautaHoje: r.pauta === diaHoje(), temas: json<string[]>(r.temas, []),
});

/** Projeto acompanhado com todas as votações (mais recentes primeiro). null se não existe ou não é acompanhado. */
export const buscarProjeto = cache(async (sigla: string, numero: number, ano: number) => {
  const [r] = await consultar<Record<string, unknown>>(
    `${SELECT_PROJETO} WHERE p.acompanhar AND p.sigla = ? AND p.numero = ? AND p.ano = ?`, [sigla, numero, ano]);
  if (!r) return null;
  const votacoes = await consultar<Record<string, unknown>>(
    `${SELECT_VOTACAO} WHERE v.projeto_id = ? ORDER BY v.data_hora DESC, v.id DESC`, [r.id]);
  return { projeto: paraProjeto(r), votacoes: votacoes.map(paraVotacao) };
});

export type ProjetoNaLista = ProjetoPublico & { ultima: VotacaoPublica | null };

/** Projetos acompanhados, cada um com a última votação principal (de qualquer Casa). */
export const carregarProjetosPublicos = cache(async (): Promise<ProjetoNaLista[]> => {
  const projetos = (await consultar<Record<string, unknown>>(`${SELECT_PROJETO} WHERE p.acompanhar`)).map(paraProjeto);
  if (!projetos.length) return [];
  const ultimas = await consultar<Record<string, unknown>>(
    `${SELECT_VOTACAO}
      WHERE v.tipo = 'principal' AND v.projeto_id IN (?)
        AND v.id = (SELECT v2.id FROM votacoes v2 WHERE v2.projeto_id = v.projeto_id AND v2.tipo = 'principal'
                     ORDER BY v2.data_hora DESC, v2.id DESC LIMIT 1)`,
    [projetos.map((p) => p.id)]);
  const porProjeto = new Map(ultimas.map((u) => [Number(u.projetoId), paraVotacao(u)]));
  return projetos
    .map((p) => ({ ...p, ultima: porProjeto.get(p.id) ?? null }))
    .sort((a, b) => (b.ultima?.dataHora ?? b.apresentadoEm ?? '').localeCompare(a.ultima?.dataHora ?? a.apresentadoEm ?? ''));
});

export type VotoCompacto = [nome: string, partido: string, uf: string, voto: VotoNormalizado, oficial: string, id: number];

/** Uma votação de projeto acompanhado, com os votos compactos, as orientações e quem tem perfil no Tribuna
 * (perfil só existe com citação publicada). */
export async function buscarVotacao(sigla: string, numero: number, ano: number, casa: Casa, idOficial: string) {
  const dados = await buscarProjeto(sigla, numero, ano);
  const votacao = dados?.votacoes.find((v) => v.casa === casa && v.idOficial === idOficial);
  if (!dados || !votacao) return null;
  const [votos, orientacoes, perfis] = await Promise.all([
    consultar<Record<string, unknown>>(
      'SELECT nome, partido, uf, voto, voto_oficial, parlamentar_id FROM votos WHERE votacao_id = ? ORDER BY nome', [votacao.id]),
    consultar<Record<string, unknown>>('SELECT bancada, orientacao, partidos FROM orientacoes WHERE votacao_id = ?', [votacao.id]),
    consultar<{ id: string }>(
      `SELECT CAST(p.id_oficial AS CHAR) AS id FROM parlamentares p JOIN votos v ON v.parlamentar_id = p.id_oficial AND v.casa = p.casa
        WHERE v.votacao_id = ? AND EXISTS (SELECT 1 FROM falas f JOIN citacoes c ON c.fala_id = f.id
                                             WHERE f.parlamentar_id = p.id AND c.status = 'publicada')`, [votacao.id]),
  ]);
  return {
    ...dados,
    votacao,
    votos: votos.map((v): VotoCompacto => [String(v.nome), String(v.partido), String(v.uf), v.voto as VotoNormalizado, String(v.voto_oficial), Number(v.parlamentar_id)]),
    orientacoes: orientacoes.map((o) => ({ bancada: String(o.bancada), orientacao: String(o.orientacao), partidos: json<string[]>(o.partidos, []) })),
    perfis: perfis.map((p) => Number(p.id)),
  };
}

/** Projetos acompanhados ligados a um tema (página do tema). */
export async function projetosDoTema(slug: string) {
  return (await carregarProjetosPublicos()).filter((p) => p.temas.includes(slug));
}

export type VotoDoParlamentar = {
  votacao: VotacaoPublica; projeto: { sigla: string; numero: number; ano: number; apelido: string | null };
  voto: VotoNormalizado; oficial: string; partido: string; orientacao: string | null;
};

/** Votos do parlamentar nas votações principais de projetos acompanhados (aba Votos do perfil). */
export async function votosDoParlamentar(casa: Casa, idOficial: number): Promise<VotoDoParlamentar[]> {
  const linhas = await consultar<Record<string, unknown>>(
    `${SELECT_VOTACAO.replace('FROM votacoes v', '')}, vo.voto, vo.voto_oficial AS oficial, vo.partido AS partidoVoto,
            p.sigla, p.numero, p.ano, p.apelido,
            (SELECT o.orientacao FROM orientacoes o WHERE o.votacao_id = v.id
               AND (o.bancada = vo.partido OR JSON_CONTAINS(o.partidos, JSON_QUOTE(vo.partido)))
             ORDER BY o.bancada = vo.partido DESC LIMIT 1) AS orientacao
       FROM votos vo JOIN votacoes v ON v.id = vo.votacao_id JOIN projetos p ON p.id = v.projeto_id
      WHERE vo.casa = ? AND vo.parlamentar_id = ? AND p.acompanhar AND v.tipo = 'principal'
      ORDER BY v.data_hora DESC LIMIT 200`, [casa, idOficial]);
  return linhas.map((r) => ({
    votacao: paraVotacao(r),
    projeto: { sigla: String(r.sigla), numero: Number(r.numero), ano: Number(r.ano), apelido: (r.apelido as string) || null },
    voto: r.voto as VotoNormalizado, oficial: String(r.oficial), partido: String(r.partidoVoto),
    orientacao: (r.orientacao as string) ?? null,
  }));
}

export type PartidoNoResultado = { partido: string; n: number; sim: number; nao: number; outros: number };
export type ResultadoPublico = {
  id: number; titulo: string; data: string; votacao: VotacaoPublica;
  projeto: { sigla: string; numero: number; ano: number; apelido: string | null; resumo: string | null };
  partidos: PartidoNoResultado[]; // as 3 maiores bancadas na votação
};

// Resultados publicados de projetos acompanhados (sem página, sem cartão), da votação mais recente para a
// mais antiga. `data` = data e hora da votação, a mesma régua das citações no feed.
export const carregarResultadosPublicados = cache(async (): Promise<ResultadoPublico[]> => {
  const linhas = await consultar<Record<string, unknown>>(
    `${SELECT_VOTACAO.replace('FROM votacoes v', '')}, r.id AS resultadoId, r.titulo, p.sigla, p.numero, p.ano, p.apelido, p.resumo
       FROM resultados r JOIN votacoes v ON v.id = r.votacao_id JOIN projetos p ON p.id = v.projeto_id
      WHERE r.status = 'publicada' AND p.acompanhar
      ORDER BY v.data_hora DESC, v.id DESC`);
  if (!linhas.length) return [];
  const bancadas = await consultar<{ votacao: number; partido: string; n: string; sim: string; nao: string }>(
    `SELECT votacao_id AS votacao, partido, COUNT(*) AS n, SUM(voto = 'sim') AS sim, SUM(voto = 'nao') AS nao
       FROM votos WHERE votacao_id IN (?) GROUP BY votacao_id, partido`, [linhas.map((l) => l.id)]);
  return linhas.map((r) => ({
    id: Number(r.resultadoId), titulo: String(r.titulo), data: String(r.dataHora), votacao: paraVotacao(r),
    projeto: { sigla: String(r.sigla), numero: Number(r.numero), ano: Number(r.ano),
      apelido: (r.apelido as string) || null, resumo: (r.resumo as string) || null },
    partidos: bancadas.filter((b) => b.votacao === Number(r.id))
      .map((b) => ({ partido: b.partido, n: Number(b.n), sim: Number(b.sim), nao: Number(b.nao), outros: Number(b.n) - Number(b.sim) - Number(b.nao) }))
      .sort((a, b) => b.n - a.n || a.partido.localeCompare(b.partido)).slice(0, 3),
  }));
});

/** Sitemap: projetos acompanhados e as votações nominais deles (AAAA-MM-DD da votação). */
export async function mapaDosProjetos() {
  const linhas = await consultar<{ sigla: string; numero: number; ano: number; apresentado: string | null;
    casa: Casa | null; idOficial: string | null; dia: string | null }>(
    `SELECT p.sigla, p.numero, p.ano, DATE_FORMAT(p.apresentado_em, '%Y-%m-%d') AS apresentado,
            v.casa, v.id_oficial AS idOficial, DATE_FORMAT(v.data_hora, '%Y-%m-%d') AS dia
       FROM projetos p LEFT JOIN votacoes v ON v.projeto_id = p.id AND v.nominal AND v.tipo IN (${COM_VOTOS_SQL})
      WHERE p.acompanhar ORDER BY p.id, v.data_hora DESC`);
  const projetos = new Map<string, { ref: { sigla: string; numero: number; ano: number }; data: string | null;
    votacoes: { casa: Casa; idOficial: string; dia: string }[] }>();
  for (const l of linhas) {
    const chave = `${l.sigla}-${l.numero}-${l.ano}`;
    const p = projetos.get(chave) ?? { ref: { sigla: l.sigla, numero: Number(l.numero), ano: Number(l.ano) }, data: l.apresentado, votacoes: [] };
    if (l.casa && l.idOficial && l.dia) {
      p.votacoes.push({ casa: l.casa, idOficial: String(l.idOficial), dia: l.dia });
      if (!p.data || l.dia > p.data) p.data = l.dia;
    }
    projetos.set(chave, p);
  }
  return [...projetos.values()];
}

/** Título do resultado da votação, se o admin publicou (a imagem usa o título revisado). */
export async function tituloPublicado(votacaoId: number) {
  const [r] = await consultar<{ titulo: string }>(
    "SELECT titulo FROM resultados WHERE votacao_id = ? AND status = 'publicada'", [votacaoId]);
  return r?.titulo ?? null;
}

/** Feed da home: citações publicadas e resultados publicados (regras de mistura em lib/feed.mjs). */
export const carregarFeed = cache(async () => {
  const [{ citacoes, temas }, resultados] = await Promise.all([carregar(), carregarResultadosPublicados()]);
  return { citacoes, temas, resultados };
});

// ---------- Aba "Mandato" (lib/mandato.ts) ----------

/** Cópia guardada dos dados do mandato e quando foi buscada (horário de Brasília, "AAAA-MM-DD HH:MM:SS"). */
export async function lerMandato(casa: Casa, idOficial: number) {
  const [r] = await consultar<{ mandato: unknown; mandato_em: string | null }>(
    'SELECT mandato, mandato_em FROM parlamentares WHERE casa = ? AND id_oficial = ?', [casa, idOficial]);
  if (!r) return null;
  return { dados: json<Record<string, unknown> | null>(r.mandato, null), em: r.mandato_em };
}

/** Grava a cópia nova. `em` vem pronto do Node, em horário de Brasília (a conexão do site não fixa fuso). */
export async function gravarMandato(casa: Casa, idOficial: number, dados: Record<string, unknown>, em: string) {
  await executar('UPDATE parlamentares SET mandato = ?, mandato_em = ? WHERE casa = ? AND id_oficial = ?',
    [JSON.stringify(dados), em, casa, idOficial]);
}
