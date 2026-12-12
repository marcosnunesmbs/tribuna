// Coleta de votações no servidor do site: disparo manual (painel), configuração e o trecho do agendador.
// A lógica é a mesma do terminal (scripts/coleta-votacoes.mjs); aqui só se abre a conexão e se dispara.
// Cada rotina usa uma conexão própria e a trava 'tribuna_votacoes', independente da do robô de falas.
import mysql from 'mysql2/promise';
import {
  atualizarPauta, atualizarSituacaoDoProjeto, atualizarSituacoes, coletarVotacoes, recoletarVotacao, sessaoEmAndamento, TRAVA,
} from '@/scripts/coleta-votacoes.mjs';
import { classificarProjetos } from '@/scripts/classificar-projetos.mjs';
import { descarregarRastreio } from '@/scripts/rastreio.mjs';
import { rotinaDaVez, INTERVALO_SESSAO } from '@/scripts/votacoes.mjs';
import { CONFIG_VOTACOES_PADRAO, type ConfigVotacoes } from '@/lib/dados';

export const PERIODO_MAXIMO = 30; // dias por coleta manual

function conexao() {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error('DATABASE_URL não definida.');
  return mysql.createConnection({ uri, dateStrings: true, charset: 'utf8mb4' });
}

const diaBrasilia = (n = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() - n * 86_400_000));
const horaBrasilia = () =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));

export async function lerConfigVotacoes(db: mysql.Connection): Promise<ConfigVotacoes> {
  const [linhas] = await db.query<mysql.RowDataPacket[]>(`SELECT valor FROM configuracoes WHERE chave = 'votacoes'`);
  const v = linhas[0]?.valor;
  const salvo = v ? (typeof v === 'string' ? JSON.parse(v) : v) : {};
  return { agendamento: { ...CONFIG_VOTACOES_PADRAO.agendamento, ...(salvo.agendamento ?? {}) } };
}

/** Há uma rotina de votações rodando agora (em qualquer processo)? */
export async function coletaRodando(db: mysql.Connection) {
  const [[r]] = await db.query<mysql.RowDataPacket[]>('SELECT IS_USED_LOCK(?) AS dono', [TRAVA]);
  return r.dono != null;
}

type Rotina = 'votacoes' | 'pauta' | 'situacao';
type Pedido = { rotina: Rotina; origem: 'manual' | 'agendada'; de?: string; ate?: string };

// Roda a rotina em segundo plano com conexão própria. Devolve 'iniciada' ou 'ocupada'.
export async function dispararColeta(pedido: Pedido): Promise<'iniciada' | 'ocupada'> {
  const db = await conexao();
  try {
    if (await coletaRodando(db)) {
      await db.end();
      return 'ocupada';
    }
  } catch (e) {
    await db.end().catch(() => {});
    throw e;
  }
  const rodar = () => {
    if (pedido.rotina === 'pauta') return atualizarPauta(db, { origem: pedido.origem });
    if (pedido.rotina === 'situacao') return atualizarSituacoes(db, { origem: pedido.origem });
    return coletarVotacoes(db, { origem: pedido.origem, de: pedido.de ?? diaBrasilia(), ate: pedido.ate ?? diaBrasilia() });
  };
  rodar()
    .then((r) => { if (r !== 'ocupado') console.log(`[votações] ${pedido.rotina} ${pedido.origem}: ${r.novas} novas, ${r.erros} erros`); })
    .catch((e) => console.error('[votações]', (e as Error).message))
    .finally(() => db.end().catch(() => {}));
  return 'iniciada';
}

/** Botão do painel: classifica um projeto agora (motor do robô). Devolve o resultado da etapa. */
export async function classificarProjetoAgora(projetoId: number) {
  const db = await conexao();
  const linhas: string[] = [];
  try {
    await db.query(`SET time_zone = '-03:00'`);
    const r = await classificarProjetos(db, { ids: [projetoId], log: (t) => linhas.push(t), tags: ['manual'] });
    void descarregarRastreio(); // o trace aparece no Langfuse na hora, sem esperar o lote
    return { ...r, log: linhas };
  } finally {
    await db.end().catch(() => {});
  }
}

/** Ao passar a acompanhar: lê a situação do projeto nas Casas na hora, sem esperar a rotina das 6h. */
export async function atualizarSituacaoAgora(projetoId: number) {
  const db = await conexao();
  try {
    await db.query(`SET time_zone = '-03:00'`);
    const [[p]] = await db.query<mysql.RowDataPacket[]>(
      'SELECT id, sigla, numero, ano, id_camara, situacao_camara, situacao_senado FROM projetos WHERE id = ?', [projetoId]);
    if (p) await atualizarSituacaoDoProjeto(db, p);
  } finally {
    await db.end().catch(() => {});
  }
}

/** Busca na Casa os votos de uma votação que passou a guardá-los (correção do tipo pelo admin). */
export async function buscarVotosDaVotacao(votacaoId: number) {
  const db = await conexao();
  try {
    const r = await recoletarVotacao(db, votacaoId);
    return r?.votos ?? 0;
  } finally {
    await db.end().catch(() => {});
  }
}

// ---------- Agendador ----------
// Chamado a cada minuto pelo agendador de lib/robo.ts, sem depender do robô de falas: cada um tem a sua
// trava. AGENDADOR=desligado desliga neste processo.

let ultimaConsultaSessao = 0; // a pergunta "há sessão?" vai às APIs no máximo a cada 10 min

async function estadoDaAgenda(db: mysql.Connection) {
  await db.query(`SET time_zone = '-03:00'`);
  const [[r]] = await db.query<mysql.RowDataPacket[]>(
    `SELECT
       MAX(CASE WHEN rotina = 'situacao' THEN DATE(inicio) END) AS situacaoEm,
       MAX(CASE WHEN rotina = 'pauta' THEN DATE(inicio) END) AS pautaEm,
       MAX(CASE WHEN rotina = 'votacoes' AND de < DATE(inicio) THEN DATE(inicio) END) AS repasseEm,
       TIMESTAMPDIFF(MINUTE, MAX(CASE WHEN rotina = 'votacoes' THEN inicio END), NOW()) AS minutos
     FROM coletas_votacoes WHERE origem = 'agendada'`,
  );
  return {
    situacaoEm: r.situacaoEm as string | null,
    pautaEm: r.pautaEm as string | null,
    repasseEm: r.repasseEm as string | null,
    minutosDesdeColeta: r.minutos == null ? null : Number(r.minutos),
  };
}

export async function verificarAgendaVotacoes() {
  if (process.env.AGENDADOR === 'desligado') return;
  let db: mysql.Connection | undefined;
  try {
    db = await conexao();
    const config = await lerConfigVotacoes(db);
    if (!config.agendamento.ativo) return;
    const hoje = diaBrasilia();
    const vez = rotinaDaVez({ hoje, hora: horaBrasilia(), ...(await estadoDaAgenda(db)) });
    await db.end();
    db = undefined;
    if (!vez) return;
    if (vez === 'sessao') {
      if (Date.now() - ultimaConsultaSessao < INTERVALO_SESSAO * 60_000) return;
      ultimaConsultaSessao = Date.now();
      if (!(await sessaoEmAndamento(hoje))) return;
    }
    const pedido: Pedido =
      vez === 'situacao' ? { rotina: 'situacao', origem: 'agendada' }
      : vez === 'pauta' ? { rotina: 'pauta', origem: 'agendada' }
      : vez === 'repasse' ? { rotina: 'votacoes', origem: 'agendada', de: diaBrasilia(2), ate: hoje }
      : { rotina: 'votacoes', origem: 'agendada', de: hoje, ate: hoje };
    const r = await dispararColeta(pedido);
    if (r === 'iniciada') console.log(`[votações] rotina agendada: ${vez}`);
  } catch (e) {
    console.error('[votações] agendador:', (e as Error).message);
  } finally {
    await db?.end().catch(() => {});
  }
}
