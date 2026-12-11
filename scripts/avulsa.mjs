// Execução avulsa: regras puras (sem banco), usadas pelo painel, pela ação do servidor e pelo terminal.
// Filtros = parlamentares e/ou temas ativos + período de/até (até 365 dias). Ver
// openspec/changes/execucao-avulsa (ou a spec `robo`) para o comportamento.
import { calcularCusto } from './custo.mjs';

export const PERIODO_MAX_DIAS = 365;
// Saída típica da IA por fala (JSON com trecho, temas e motivo), para a estimativa.
export const TOKENS_SAIDA_POR_FALA = 300;

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'AAAA-MM-DD' válido → Date em UTC (meia-noite); senão null. */
function lerData(s) {
  const m = DATA.exec(String(s ?? '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}

/** Dias do período, contando os dois extremos (01/01 a 01/01 = 1). */
export function diasDoPeriodo(de, ate) {
  const a = lerData(de);
  const b = lerData(ate);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
}

const lista = (v) =>
  (Array.isArray(v) ? v : String(v ?? '').split(','))
    .map((x) => String(x).trim())
    .filter(Boolean);

/**
 * Confere e normaliza os filtros. Parlamentar por id interno ("12") ou "casa:id_oficial"
 * ("camara:204534"); tema pelo slug. Só ativos.
 * @param {{ parlamentares?: unknown, temas?: unknown, de?: string, ate?: string }} entrada
 * @param {{ parlamentaresAtivos: { id: number, nome: string, casa: string, id_oficial: string|number }[],
 *   temasAtivos: { id: number, slug: string, nome: string }[] }} cadastro
 * @returns {{ ok: true, filtros: Filtros } | { ok: false, erro: string }}
 */
export function validarFiltros(entrada, { parlamentaresAtivos, temasAtivos }) {
  const pedidosP = [...new Set(lista(entrada.parlamentares))];
  const pedidosT = [...new Set(lista(entrada.temas))];
  if (!pedidosP.length && !pedidosT.length) {
    return { ok: false, erro: 'Escolha ao menos um parlamentar ou um tema.' };
  }

  const de = String(entrada.de ?? '').trim();
  const ate = String(entrada.ate ?? '').trim();
  if (!lerData(de) || !lerData(ate)) return { ok: false, erro: 'Informe as datas de início e fim do período.' };
  const dias = diasDoPeriodo(de, ate);
  if (dias < 1) return { ok: false, erro: 'A data de início é depois da data de fim.' };
  if (dias > PERIODO_MAX_DIAS) {
    return { ok: false, erro: `O período tem ${dias} dias; o máximo é ${PERIODO_MAX_DIAS}.` };
  }

  const parlamentares = [];
  for (const pedido of pedidosP) {
    const p = pedido.includes(':')
      ? parlamentaresAtivos.find((x) => `${x.casa}:${x.id_oficial}` === pedido.toLowerCase())
      : parlamentaresAtivos.find((x) => String(x.id) === pedido);
    if (!p) return { ok: false, erro: `Parlamentar não encontrado ou desativado: ${pedido}.` };
    if (!parlamentares.some((x) => x.id === p.id)) parlamentares.push({ id: Number(p.id), nome: p.nome });
  }
  const temas = [];
  for (const pedido of pedidosT) {
    const t = temasAtivos.find((x) => x.slug === pedido);
    if (!t) return { ok: false, erro: `Tema não encontrado ou desativado: ${pedido}.` };
    temas.push({ id: Number(t.id), slug: t.slug, nome: t.nome });
  }
  return { ok: true, filtros: { parlamentares, temas, de, ate } };
}

/**
 * WHERE das falas elegíveis (alias `f` para `falas`):
 * com transcrição, no período, dos parlamentares do filtro, sem citação em nenhum status;
 * "analisada sem citação" só entra quando há filtro de tema (sem ele, só as nunca analisadas).
 * @param {Filtros} filtros
 */
export function condicaoElegiveis(filtros) {
  const partes = [
    "f.transcricao IS NOT NULL AND f.transcricao <> ''",
    'f.data >= ? AND f.data < DATE_ADD(?, INTERVAL 1 DAY)',
    'NOT EXISTS (SELECT 1 FROM citacoes c WHERE c.fala_id = f.id)',
  ];
  const params = [filtros.de, filtros.ate];
  if (filtros.parlamentares.length) {
    partes.push(`f.parlamentar_id IN (${filtros.parlamentares.map(() => '?').join(', ')})`);
    params.push(...filtros.parlamentares.map((p) => p.id));
  }
  if (!filtros.temas.length) partes.push('f.analisada_em IS NULL');
  return { sql: partes.join(' AND '), params };
}

/**
 * Custo estimado da IA, em US$. Entrada ≈ caracteres / 4 (transcrições até 60 mil + a parte fixa
 * do prompt em cada fala); saída fixa por fala. Não conta a segunda tentativa.
 * Devolve 0 para palavras-chave e null quando não há preço.
 * @param {{ motor: string, falas: number, caracteres: number, caracteresFixos: number,
 *   precos: { manual?: any, catalogo?: any } }} p
 */
export function estimarCusto({ motor, falas, caracteres, caracteresFixos, precos }) {
  if (motor === 'palavras-chave' || !falas) return 0;
  const preco = precos?.manual ?? precos?.catalogo ?? null;
  if (!preco) return null;
  // Por fala média: o preço pode mudar com o tamanho do prompt (faixa de prompt longo).
  const entradaMedia = Math.ceil((Number(caracteres) + falas * Number(caracteresFixos)) / 4 / falas);
  return falas * calcularCusto({ entrada: entradaMedia, saida: TOKENS_SAIDA_POR_FALA }, preco);
}

const dataBr = (s) => s.split('-').reverse().join('/');

/** Resumo para o histórico e o log: "João Exemplo · tema Saúde · 01/02/2026 a 31/03/2026". */
export function resumoFiltros(filtros) {
  if (!filtros) return '';
  const partes = [];
  const { parlamentares = [], temas = [] } = filtros;
  if (parlamentares.length === 1) partes.push(parlamentares[0].nome);
  else if (parlamentares.length > 1) partes.push(`${parlamentares.length} parlamentares`);
  if (temas.length === 1) partes.push(`tema ${temas[0].nome}`);
  else if (temas.length > 1) partes.push(`${temas.length} temas`);
  if (filtros.de && filtros.ate) partes.push(`${dataBr(filtros.de)} a ${dataBr(filtros.ate)}`);
  return partes.join(' · ');
}

/**
 * @typedef {{ parlamentares: { id: number, nome: string }[], temas: { id: number, slug: string, nome: string }[],
 *   de: string, ate: string }} Filtros
 */
