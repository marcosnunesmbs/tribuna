// Regras da faixa de novidades e do leitor de stories do feed. Funções puras (testadas em
// lib/vistos.test.mjs): quem lê e grava o localStorage é app/componentes/vistos.ts.
// A lista de vistas fica só no navegador do visitante e nunca vai ao servidor.

export const CHAVE_VISTOS = 'tribuna:vistos';
export const JANELA_DIAS = 14; // padrão; no site vem da configuração `stories_dias` (tabela parametros)
export const MAX_VISTAS = 500;
export const MAX_ITENS = 200; // teto da lista que o feed manda ao navegador
export const SEGUNDOS_PARA_VISTO = 2;

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * @typedef {{ id: string, parlamentarId: string, casa: 'camara'|'senado', parlamentar: string,
 *   data: string, publicadaEm: number, trecho: string }} ItemBase
 * `data`: AAAA-MM-DDTHH:MM da fala (ordena como texto). `publicadaEm`: ms desde 1970.
 */

/**
 * Lê o que foi guardado. Qualquer coisa fora do formato { id: instante } vira lista vazia
 * (ou perde só as entradas ruins): um armazenamento corrompido não pode quebrar o feed.
 * @param {string | null | undefined} texto
 * @returns {Record<string, number>}
 */
export function lerVistos(texto) {
  if (!texto) return {};
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    return {};
  }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return {};
  /** @type {Record<string, number>} */
  const vistos = {};
  for (const [id, quando] of Object.entries(dados)) {
    if (typeof quando === 'number' && Number.isFinite(quando) && id.length <= 80) vistos[id] = quando;
  }
  return vistos;
}

/**
 * Marca uma citação como vista. Já vista: devolve o mesmo objeto (nada a gravar).
 * Acima de MAX_VISTAS, saem as vistas há mais tempo.
 * @param {Record<string, number>} vistos
 * @param {string} id
 * @param {number} agora
 * @returns {Record<string, number>}
 */
export function marcarVisto(vistos, id, agora) {
  if (id in vistos) return vistos;
  const entradas = [...Object.entries(vistos), [id, agora]];
  if (entradas.length > MAX_VISTAS) {
    entradas.sort((a, b) => Number(a[1]) - Number(b[1]));
    entradas.splice(0, entradas.length - MAX_VISTAS);
  }
  return Object.fromEntries(entradas);
}

const FUSO_BRASILIA_MS = 3 * 60 * 60 * 1000; // UTC-3, sem horário de verão desde 2019

/**
 * Fala dentro da janela de novidades: conta a data da fala, não a da publicação.
 * Em dias de calendário de Brasília: com `dias` = 1, entram as falas de hoje e de ontem.
 * @param {string} data AAAA-MM-DDTHH:MM da fala, horário de Brasília
 * @param {number} agora ms desde 1970
 */
export const naJanela = (data, /** @type {number} */ agora, dias = JANELA_DIAS) =>
  data.slice(0, 10) >= new Date(agora - FUSO_BRASILIA_MS - dias * DIA_MS).toISOString().slice(0, 10);

/**
 * Separa as citações da janela em novas (nunca vistas neste navegador) e já vistas.
 * As vistas vêm da publicação mais recente para a mais antiga (ordem do "Rever").
 * @template {ItemBase} T
 * @param {T[]} itens
 * @param {Record<string, number>} vistos
 * @param {number} agora
 * @param {number} [dias]
 * @returns {{ novas: T[], vistas: T[] }}
 */
export function separar(itens, vistos, agora, dias = JANELA_DIAS) {
  const recentes = itens.filter((c) => naJanela(c.data, agora, dias));
  return {
    novas: recentes.filter((c) => !(c.id in vistos)),
    vistas: recentes.filter((c) => c.id in vistos).sort((a, b) => b.publicadaEm - a.publicadaEm),
  };
}

/**
 * Uma rodinha por parlamentar. Rodinhas: da publicação mais recente para a mais antiga.
 * Dentro de cada uma: da fala mais antiga para a mais nova, como uma sequência de stories.
 * @template {ItemBase} T
 * @param {T[]} novas
 * @returns {{ chave: string, parlamentarId: string, casa: 'camara'|'senado', parlamentar: string, itens: T[] }[]}
 */
export function agrupar(novas) {
  /** @type {Map<string, T[]>} */
  const grupos = new Map();
  for (const c of novas) {
    const chave = `${c.casa}:${c.parlamentarId}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), c]);
  }
  const ultima = (/** @type {T[]} */ itens) => Math.max(...itens.map((c) => c.publicadaEm));
  return [...grupos]
    .map(([chave, itens]) => ({
      chave,
      parlamentarId: itens[0].parlamentarId,
      casa: itens[0].casa,
      parlamentar: itens[0].parlamentar,
      itens: [...itens].sort((a, b) => a.data.localeCompare(b.data) || a.publicadaEm - b.publicadaEm),
    }))
    .sort((a, b) => ultima(b.itens) - ultima(a.itens));
}

/**
 * Quanto tempo um story fica na tela antes de avançar sozinho, em ms:
 * 4 s mais 1 s a cada 15 caracteres do trecho.
 * @param {string} trecho
 */
export const duracaoStory = (trecho) => 4000 + Math.floor(trecho.length / 15) * 1000;
