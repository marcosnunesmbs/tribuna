// Robô no servidor do site: execução manual (painel), teste de motor e agendador periódico.
// A lógica é a mesma do terminal (scripts/execucao.mjs); aqui só se abre a conexão e se dispara.
// Só no servidor (Node): usa child_process e uma conexão MySQL dedicada por execução.
import mysql from 'mysql2/promise';
import { abrirExecucao, cadastroParaFiltros, lerConfig, minutosDesdeUltima, previaAvulsa } from '@/scripts/execucao.mjs';
import { resumoFiltros, validarFiltros } from '@/scripts/avulsa.mjs';
import { analisar, carregarTemasAtivos } from '@/scripts/selecao.mjs';
import { MOTORES, rotuloMotor } from '@/scripts/ia.mjs';
import { formatarUsd } from '@/scripts/custo.mjs';
import { carregarPrecos, gravarUso } from '@/scripts/uso-ia.mjs';
import { descarregarRastreio } from '@/scripts/rastreio.mjs';
import { verificarAgendaVotacoes } from '@/lib/votacoes';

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
// `semColeta`: só analisa as falas que já aguardam análise (até o limite configurado).
export async function dispararExecucao(origem: 'manual' | 'agendada', ajustes: { dias?: number; semColeta?: boolean } = {}) {
  const db = await conexao();
  try {
    const config = await lerConfig(db);
    const exec = await abrirExecucao(db, {
      origem,
      semColeta: ajustes.semColeta ?? false,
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

// ---------- Execução avulsa ----------
// Filtros (parlamentares, temas, período) conferidos por validarFiltros (scripts/avulsa.mjs) aqui no
// servidor, mesmo que o painel já tenha conferido. Motor, modelo, limite e paralelo são só desta execução.

export type AjustesAvulsa = { motor: Motor; modelo: string; limite: number; paralelo: number };
export type EntradaFiltros = { parlamentares: string[]; temas: string[]; de: string; ate: string };
export type Previa = { total: number; analisadas: number; custo: number | null; temas: string[] };
type Filtros = {
  parlamentares: { id: number; nome: string }[];
  temas: { id: number; slug: string; nome: string }[];
  de: string;
  ate: string;
};

async function filtrosValidos(db: mysql.Connection, entrada: EntradaFiltros) {
  return validarFiltros(entrada, await cadastroParaFiltros(db)) as { ok: true; filtros: Filtros } | { ok: false; erro: string };
}

/** Prévia: falas elegíveis já no banco e custo estimado. Não pega a trava. */
export async function calcularPreviaAvulsa(entrada: EntradaFiltros, ajustes: AjustesAvulsa) {
  const db = await conexao();
  try {
    const v = await filtrosValidos(db, entrada);
    if (!v.ok) return { ok: false as const, erro: v.erro };
    const previa = (await previaAvulsa(db, { filtros: v.filtros, ...ajustes })) as Previa;
    return { ok: true as const, previa, resumo: resumoFiltros(v.filtros) as string };
  } finally {
    await db.end().catch(() => {});
  }
}

/** Abre a execução avulsa e deixa rodando em segundo plano. */
export async function dispararAvulsa(entrada: EntradaFiltros, ajustes: AjustesAvulsa) {
  const db = await conexao();
  try {
    const v = await filtrosValidos(db, entrada);
    if (!v.ok) {
      await db.end();
      return { estado: 'invalida' as const, erro: v.erro };
    }
    const exec = await abrirExecucao(db, { origem: 'avulsa', filtros: v.filtros, ...ajustes });
    if (!exec) {
      await db.end();
      return { estado: 'ocupada' as const };
    }
    exec.rodar()
      .catch((e: Error) => console.error('[robô] execução avulsa falhou:', e))
      .finally(() => db.end().catch(() => {}));
    return { estado: 'iniciada' as const };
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
    // Devolve o custo gravado: vai também para o trace no Langfuse.
    const aoUsar = async (uso: Uso | null) => {
      if (!uso) return null;
      gasto.chamadas++;
      gasto.entrada += uso.entrada;
      gasto.saida += uso.saida + uso.raciocinio;
      try {
        const g = await gravarUso(db, { teste: true, motor, modelo, uso, precos });
        if (g?.custo == null) gasto.semPreco = true;
        else gasto.custo += g.custo;
        return g?.custo ?? null;
      } catch {
        return null; // gravação do uso nunca derruba o teste
      }
    };
    const r = (await analisar(FALA_TESTE, temas, {
      motor, modelo, aoUsar, rastreio: { tags: ['teste'], metadata: { origem: 'teste' } },
    })) as Analise;
    void descarregarRastreio(); // o trace do teste aparece no Langfuse na hora, sem esperar o lote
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
  // Duas checagens independentes: robô de falas e coleta de votações (cada uma com a sua trava).
  const verificar = () => { void verificarAgenda(); void verificarAgendaVotacoes(); };
  global.__agendadorTribuna = setInterval(verificar, MINUTO);
  setTimeout(verificar, 15_000);
}
