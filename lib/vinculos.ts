// "Vincular citações publicadas a projetos" (/admin/projetos): roda em segundo plano, uma por vez
// (GET_LOCK 'tribuna_vinculo'), com o motor e o modelo do robô de falas. O andamento e o resultado da última
// ficam em `configuracoes` (chave `vinculo`), lidos pelo painel. Lógica em scripts/vincular-projetos.mjs.
import mysql from 'mysql2/promise';
import { motorDoRobo } from '@/scripts/classificar-projetos.mjs';
import { TRAVA_VINCULO, vincularCitacoes } from '@/scripts/vincular-projetos.mjs';
import { descarregarRastreio } from '@/scripts/rastreio.mjs';

export type EstadoVinculo = {
  inicio: string; fim: string | null; status: 'rodando' | 'ok' | 'erro'; dias: number | null; todas: boolean;
  conferidas: number; ligadas: number; erros: number; log: string[]; vinculos: { citacao: string; projeto: number }[];
};

function conexao() {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error('DATABASE_URL não definida.');
  return mysql.createConnection({ uri, dateStrings: true, charset: 'utf8mb4' });
}

const agora = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}).format(new Date());

async function gravarEstado(db: mysql.Connection, e: EstadoVinculo) {
  await db.query(
    `INSERT INTO configuracoes (chave, valor) VALUES ('vinculo', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)`,
    [JSON.stringify({ ...e, log: e.log.slice(-300) })]);
}

export async function lerEstadoVinculo(): Promise<EstadoVinculo | null> {
  const db = await conexao();
  try {
    const [linhas] = await db.query<mysql.RowDataPacket[]>(`SELECT valor FROM configuracoes WHERE chave = 'vinculo'`);
    const v = linhas[0]?.valor;
    if (!v) return null;
    const e = (typeof v === 'string' ? JSON.parse(v) : v) as EstadoVinculo;
    // Ficou "rodando" sem ninguém com a trava (servidor reiniciou no meio): mostra como interrompida.
    if (e.status === 'rodando') {
      const [[r]] = await db.query<mysql.RowDataPacket[]>('SELECT IS_USED_LOCK(?) AS dono', [TRAVA_VINCULO]);
      if (r.dono == null) return { ...e, status: 'erro', log: [...e.log, 'Interrompida (o servidor reiniciou?).'] };
    }
    return e;
  } finally {
    await db.end().catch(() => {});
  }
}

/** Dispara em segundo plano. Devolve 'ocupada' se já houver uma rodando. */
export async function dispararVinculo({ dias, todas }: { dias: number | null; todas: boolean }): Promise<'iniciada' | 'ocupada'> {
  const db = await conexao();
  let comTrava = false;
  try {
    await db.query(`SET time_zone = '-03:00'`);
    const [[{ ok }]] = await db.query<mysql.RowDataPacket[]>('SELECT GET_LOCK(?, 0) AS ok', [TRAVA_VINCULO]);
    if (ok !== 1) return 'ocupada';
    comTrava = true;
  } finally {
    if (!comTrava) await db.end().catch(() => {});
  }
  const estado: EstadoVinculo = {
    inicio: agora(), fim: null, status: 'rodando', dias, todas, conferidas: 0, ligadas: 0, erros: 0, log: [], vinculos: [],
  };
  let ultimaGravacao = 0;
  const log = (t: string) => {
    estado.log.push(t);
    if (Date.now() - ultimaGravacao > 3000) {
      ultimaGravacao = Date.now();
      void gravarEstado(db, estado).catch(() => {});
    }
  };
  (async () => {
    try {
      await gravarEstado(db, estado);
      const { motor, modelo } = await motorDoRobo(db);
      const r = await vincularCitacoes(db, { motor, modelo, dias, todas, log });
      Object.assign(estado, { conferidas: r.conferidas, ligadas: r.ligadas, erros: r.erros, vinculos: r.vinculos, status: 'ok' });
    } catch (e) {
      estado.status = 'erro';
      estado.log.push(`Erro: ${(e as Error).message}`);
    } finally {
      estado.fim = agora();
      void descarregarRastreio(); // traces no Langfuse sem esperar o próximo lote
      await gravarEstado(db, estado).catch(() => {});
      await db.query('SELECT RELEASE_LOCK(?)', [TRAVA_VINCULO]).catch(() => {});
      await db.end().catch(() => {});
    }
  })();
  return 'iniciada';
}
