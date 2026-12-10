// Robô no servidor do site: execução manual (painel), teste de motor e agendador periódico.
// A lógica é a mesma do terminal (scripts/execucao.mjs); aqui só se abre a conexão e se dispara.
// Só no servidor (Node): usa child_process e uma conexão MySQL dedicada por execução.
import mysql from 'mysql2/promise';
import { abrirExecucao, lerConfig, minutosDesdeUltima } from '@/scripts/execucao.mjs';
import { analisar, carregarTemasAtivos } from '@/scripts/selecao.mjs';
import { MOTORES, rotuloMotor } from '@/scripts/ia.mjs';
import { formatarUsd } from '@/scripts/custo.mjs';
import { carregarPrecos, gravarUso } from '@/scripts/uso-ia.mjs';

export type Motor = keyof typeof MOTORES;

type Uso = { entrada: number; entradaCache: number; saida: number; raciocinio: number; custo: number | null; idExterno: string | null };

// Resultado de analisar() (scripts/selecao.mjs), que o TypeScript não deduz do JavaScript.
type Analise =
  | { tipo: 'citacao'; trecho: string; contexto: string; temas: string[]; motivo: string }
  | { tipo: 'nada' | 'rejeitada'; motivo: string };

function conexao() {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error('DATABASE_URL não definida.');
  return mysql.createConnection({ uri, dateStrings: true, charset: 'utf8mb4' });
}

// Abre a execução (pega a trava) e deixa rodando em segundo plano.
// Devolve 'iniciada' ou 'ocupada' (já há uma rodando, em qualquer processo).
export async function dispararExecucao(origem: 'manual' | 'agendada', ajustes: { dias?: number } = {}) {
  const db = await conexao();
  try {
    const config = await lerConfig(db);
    const exec = await abrirExecucao(db, {
      origem,
      dias: ajustes.dias ?? config.dias,
      motor: config.motor,
      modelo: config.modelos[config.motor],
      limite: config.limite,
      paralelo: config.paralelo,
    });
    if (!exec) {
      await db.end();
      return 'ocupada' as const;
    }
    exec.rodar()
      .catch((e: Error) => console.error('[robô] execução falhou:', e))
      .finally(() => db.end().catch(() => {}));
    return 'iniciada' as const;
  } catch (e) {
    await db.end().catch(() => {});
    throw e;
  }
}

// Fala fictícia para o botão "Testar": confere se o motor responde e se o trecho volta literal.
const FALA_TESTE = {
  transcricao:
    'O SR. PARLAMENTAR DE TESTE (PX - AC) – Bom dia a todos.\n' +
    'Precisamos ampliar o orçamento da saúde básica nos municípios do interior, porque as filas nos postos só aumentam e ' +
    'as famílias esperam meses por uma consulta.\n' +
    'Também quero registrar que a merenda escolar está atrasada há meses em várias cidades, e isso prejudica o aprendizado das crianças.',
  parlamentar: 'Parlamentar de Teste',
  partido: 'PX',
  uf: 'AC',
  casa: 'camara',
  data: '01/12/2026',
  tipo: 'Breves Comunicações',
};

export async function testarMotor(motor: Motor, modelo: string) {
  const db = await conexao();
  const inicio = Date.now();
  try {
    const temas = await carregarTemasAtivos(db);
    // O teste também paga a IA: grava o uso como teste (sem execução) e mostra o custo.
    const avisos: string[] = [];
    const precos = motor === 'palavras-chave' ? {} : await carregarPrecos(db, motor, modelo, (t: string) => avisos.push(t));
    const gasto = { chamadas: 0, entrada: 0, saida: 0, custo: 0, semPreco: false };
    const aoUsar = async (uso: Uso | null) => {
      if (!uso) return;
      gasto.chamadas++;
      gasto.entrada += uso.entrada;
      gasto.saida += uso.saida + uso.raciocinio;
      try {
        const g = await gravarUso(db, { teste: true, motor, modelo, uso, precos });
        if (g?.custo == null) gasto.semPreco = true;
        else gasto.custo += g.custo;
      } catch {
        // gravação do uso nunca derruba o teste
      }
    };
    const r = (await analisar(FALA_TESTE, temas, { motor, modelo, aoUsar })) as Analise;
    const ms = Date.now() - inicio;
    const custo = gasto.chamadas
      ? ` · ${gasto.entrada} tokens de entrada, ${gasto.saida} de saída, ` +
        (gasto.semPreco ? 'sem preço (informe o preço do modelo no painel de custo)' : formatarUsd(gasto.custo))
      : '';
    const mensagem = (r.tipo === 'citacao'
      ? `Respondeu em ${(ms / 1000).toFixed(1)} s com trecho literal: “${r.trecho}” [${r.temas.join(', ')}]`
      : r.tipo === 'nada'
        ? `Respondeu em ${(ms / 1000).toFixed(1)} s, sem trecho: ${r.motivo}`
        : `Respondeu em ${(ms / 1000).toFixed(1)} s, mas o trecho não era literal (seria descartado).`) + custo;
    return { ok: r.tipo !== 'rejeitada', mensagem, motor: rotuloMotor(motor, modelo) };
  } catch (e) {
    return { ok: false, mensagem: (e as Error).message.slice(0, 400), motor: rotuloMotor(motor, modelo) };
  } finally {
    await db.end().catch(() => {});
  }
}

// ---------- Agendador ----------
// Confere a cada minuto se já passou o intervalo desde a última execução (de qualquer origem).
// Roda dentro do processo do site (npm run dev / npm start); vários processos não brigam: a trava
// do MySQL deixa só um executar. AGENDADOR=desligado desliga neste processo.

const MINUTO = 60_000;
const global = globalThis as unknown as { __agendadorTribuna?: ReturnType<typeof setInterval> };

async function verificarAgenda() {
  if (process.env.AGENDADOR === 'desligado') return;
  let db: mysql.Connection | undefined;
  try {
    db = await conexao();
    const config = await lerConfig(db);
    if (!config.agendamento.ativo) return;
    const passados = await minutosDesdeUltima(db);
    if (passados != null && passados < config.agendamento.intervaloHoras * 60) return;
    await db.end();
    db = undefined;
    const r = await dispararExecucao('agendada');
    if (r === 'iniciada') console.log('[robô] execução agendada iniciada');
  } catch (e) {
    console.error('[robô] agendador:', (e as Error).message);
  } finally {
    await db?.end().catch(() => {});
  }
}

export function iniciarAgendador() {
  if (global.__agendadorTribuna) return; // recarga do dev: um só
  global.__agendadorTribuna = setInterval(verificarAgenda, MINUTO);
  setTimeout(verificarAgenda, 15_000);
}
