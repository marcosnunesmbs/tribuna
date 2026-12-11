// Páginas de índice (/parlamentares e /temas): contagens a partir das citações publicadas e o tamanho
// de cada tema na nuvem. Puro, testado em lib/indices.test.mjs.

/**
 * Citações publicadas por parlamentar, com chave `casa:id oficial` (o mesmo id pode existir nas duas Casas).
 * @param {{ casa: string, parlamentarId: string|number }[]} citacoes
 * @returns {Map<string, number>}
 */
export function contarPorParlamentar(citacoes) {
  const m = new Map();
  for (const c of citacoes) {
    const k = `${c.casa}:${c.parlamentarId}`;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

/**
 * Citações publicadas por tema (uma citação pode ter vários temas).
 * @param {{ temas: string[] }[]} citacoes
 * @returns {Map<string, number>}
 */
export function contarPorTema(citacoes) {
  const m = new Map();
  for (const c of citacoes) for (const t of new Set(c.temas)) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

/**
 * Faixa de tamanho na nuvem, de 0 (menor) a 3 (maior), pela posição de `n` entre o mínimo e o máximo
 * em escala logarítmica: um tema muito grande não achata os demais. Todos iguais: faixa 1.
 * @param {number} n
 * @param {number} min
 * @param {number} max
 * @returns {0|1|2|3}
 */
export function faixaDaNuvem(n, min, max) {
  if (max <= min) return 1;
  const p = (Math.log(n) - Math.log(min)) / (Math.log(max) - Math.log(min));
  return /** @type {0|1|2|3} */ (Math.min(3, Math.max(0, Math.floor(p * 4))));
}

/**
 * Temas em alta: os mais citados entre as citações publicadas nos últimos `dias` (pela publicação),
 * em ordem de quantidade (empate: ordem alfabética do slug). Sem nada no período, usa todas.
 * @param {{ temas: string[], publicadaEm: number }[]} citacoes
 * @param {number} agora ms desde 1970
 * @param {{ dias?: number, limite?: number }} [opcoes]
 * @returns {[string, number][]}
 */
export function temasEmAlta(citacoes, agora, { dias = 30, limite = 8 } = {}) {
  const desde = agora - dias * 24 * 60 * 60 * 1000;
  const recentes = citacoes.filter((c) => c.publicadaEm >= desde);
  return [...contarPorTema(recentes.length > 0 ? recentes : citacoes)]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limite);
}

/**
 * Partidos com citação publicada, pela filiação da época da fala (como as páginas de partido):
 * sigla, citações e parlamentares distintos. Ordem alfabética.
 */
export function contarPorPartido(citacoes) {
  const mapa = new Map();
  for (const c of citacoes) {
    if (!c.partido) continue;
    const p = mapa.get(c.partido) ?? { sigla: c.partido, citacoes: 0, pessoas: new Set() };
    p.citacoes += 1;
    p.pessoas.add(`${c.casa}:${c.parlamentarId}`);
    mapa.set(c.partido, p);
  }
  return [...mapa.values()]
    .map(({ sigla, citacoes: n, pessoas }) => ({ sigla, citacoes: n, parlamentares: pessoas.size }))
    .sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR'));
}
