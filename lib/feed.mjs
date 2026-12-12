// Feed da home: citações publicadas e resultados de votação publicados, da mais recente para a mais antiga
// (data da fala ou data e hora da votação). Puro, testado em feed.test.mjs.

export const LOTE = 5;

/** Quantas publicações mostrar: múltiplo de 5, no mínimo 5; inválido volta a 5. */
export function quantasMostrar(/** @type {string | undefined} */ valor) {
  const n = Math.floor(Number(valor));
  return Number.isFinite(n) && n >= 1 ? Math.ceil(n / LOTE) * LOTE : LOTE;
}

/**
 * Junta as duas listas pela data (AAAA-MM-DDTHH:MM), mais recente primeiro. No empate, o resultado vem antes;
 * dentro de cada tipo, a ordem recebida é mantida.
 * @template C, R
 * @param {(C & { data: string })[]} citacoes @param {(R & { data: string })[]} resultados
 * @returns {({ tipo: 'citacao', data: string, item: C } | { tipo: 'resultado', data: string, item: R })[]}
 */
export function misturar(citacoes, resultados) {
  const todas = [
    ...resultados.map((item, i) => ({ tipo: /** @type {const} */ ('resultado'), data: item.data, item, i })),
    ...citacoes.map((item, i) => ({ tipo: /** @type {const} */ ('citacao'), data: item.data, item, i: i + resultados.length })),
  ];
  todas.sort((a, b) => b.data.localeCompare(a.data) || a.i - b.i);
  return todas.map(({ i, ...p }) => /** @type {any} */ (p));
}

/** As `mostrar` primeiras e se há mais. `mostrar` passa por `quantasMostrar` antes. */
export function fatiar(/** @type {any[]} */ publicacoes, /** @type {number} */ mostrar) {
  return { visiveis: publicacoes.slice(0, mostrar), temMais: publicacoes.length > mostrar };
}
