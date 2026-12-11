// Busca por palavras nas citações (puro, testado em busca.test.mjs).
// Sem acento e sem diferença de caixa; cada palavra casa com o começo de uma palavra do texto
// ("empresa" acha "empresas", mas "presa" não acha "empresa"). Todas as palavras precisam aparecer,
// em qualquer ordem e distância, na citação, no nome do parlamentar ou no parágrafo de onde ela saiu.

const PARADAS = new Set(
  'a o as os e é de da do das dos em na no nas nos um uma uns umas por pela pelo para pra com sem que se ao aos à às ou'.split(' '),
);
const LETRA = /[\p{L}\p{N}]/u;
const tirarAcento = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Palavras da busca, sem acento. Palavras vazias ("de", "a"...) só contam se a busca for só delas. */
export function termosDaBusca(q) {
  const todas = [...new Set(tirarAcento(String(q ?? '')).split(/[^\p{L}\p{N}]+/u).filter(Boolean))];
  const fortes = todas.filter((p) => !PARADAS.has(p));
  const palavras = fortes.length ? fortes : todas;
  return { palavras, frase: todas.join(' ') };
}

// Texto sem acento + de onde veio cada letra no original (para marcar no texto de verdade).
function indexar(texto) {
  let norm = '';
  const origem = [];
  for (let i = 0; i < texto.length; i++) {
    const n = tirarAcento(texto[i]);
    for (const ch of n) {
      norm += ch;
      origem.push(i);
    }
  }
  origem.push(texto.length);
  return { norm, origem };
}

const comecoDePalavra = (norm, i) => i === 0 || !LETRA.test(norm[i - 1]);

// Trechos [início, fim) no texto normalizado onde a palavra começa uma palavra; a marca vai até o fim dela.
function acharPalavra(norm, palavra) {
  const achados = [];
  for (let i = norm.indexOf(palavra); i >= 0; i = norm.indexOf(palavra, i + 1)) {
    if (!comecoDePalavra(norm, i)) continue;
    let fim = i + palavra.length;
    while (fim < norm.length && LETRA.test(norm[fim])) fim++;
    achados.push([i, fim]);
  }
  return achados;
}

function juntar(trechos) {
  const ordem = [...trechos].sort((a, b) => a[0] - b[0]);
  const saida = [];
  for (const [a, b] of ordem) {
    const ultimo = saida[saida.length - 1];
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else saida.push([a, b]);
  }
  return saida;
}

/**
 * Onde as palavras aparecem no texto: `marcas` em posições do texto original, já juntas e em ordem;
 * `achadas`, quais palavras apareceram; `frase`, se a busca inteira aparece seguida.
 */
export function localizar(texto, termos) {
  const { norm, origem } = indexar(String(texto ?? ''));
  const achadas = new Set();
  const brutas = [];
  for (const p of termos.palavras) {
    const a = acharPalavra(norm, p);
    if (a.length) achadas.add(p);
    brutas.push(...a);
  }
  const frase = termos.frase.includes(' ')
    ? acharPalavra(norm, termos.frase).length > 0
    : achadas.size > 0 && termos.palavras.length === 1;
  const marcas = juntar(brutas).map(([a, b]) => [origem[a], origem[b]]);
  return { marcas, achadas, frase };
}

const JANELA = 90; // letras antes e depois, no recorte do contexto

/** Recorte do parágrafo em volta da posição, cortado em espaço, com reticências e as marcas ajustadas. */
export function recortar(texto, marcas, centro) {
  let de = Math.max(0, centro - JANELA);
  let ate = Math.min(texto.length, centro + JANELA);
  if (de > 0) { const e = texto.indexOf(' ', de); de = e >= 0 && e < centro ? e + 1 : de; }
  if (ate < texto.length) { const e = texto.lastIndexOf(' ', ate); ate = e > centro ? e : ate; }
  const prefixo = de > 0 ? '… ' : '';
  const ajuste = prefixo.length - de;
  return {
    texto: `${prefixo}${texto.slice(de, ate).trim()}${ate < texto.length ? ' …' : ''}`,
    marcas: marcas.filter(([a, b]) => a >= de && b <= ate).map(([a, b]) => [a + ajuste, b + ajuste]),
  };
}

/**
 * Nível da citação para a busca (menor vem antes) ou null se não serve:
 * 0 frase inteira na citação · 1 todas as palavras na citação · 2 com o nome do parlamentar ·
 * 3 alguma palavra só no contexto. `trecho`: marcas na citação; `contexto`: recorte do parágrafo
 * mostrando uma palavra que não está na citação (só no nível 3).
 */
export function classificar(c, termos) {
  if (!termos.palavras.length) return null;
  const noTrecho = localizar(c.trecho, termos);
  const total = termos.palavras.length;
  if (noTrecho.achadas.size === total) return { nivel: noTrecho.frase ? 0 : 1, trecho: noTrecho.marcas };
  const noNome = localizar(c.parlamentar, termos);
  const juntas = new Set([...noTrecho.achadas, ...noNome.achadas]);
  if (juntas.size === total) return { nivel: 2, trecho: noTrecho.marcas };
  const noContexto = localizar(c.contexto, termos);
  for (const p of noContexto.achadas) juntas.add(p);
  if (juntas.size < total) return null;
  // Mostra a primeira marca do parágrafo que cai fora da citação.
  const inicioTrecho = c.contexto.indexOf(c.trecho);
  const fora = noContexto.marcas.find(([a, b]) => inicioTrecho < 0 || b <= inicioTrecho || a >= inicioTrecho + c.trecho.length)
    ?? noContexto.marcas[0];
  return { nivel: 3, trecho: noTrecho.marcas, contexto: recortar(c.contexto, noContexto.marcas, fora[0]) };
}

/** Filtra e ordena pelo nível; dentro do nível, mantém a ordem recebida (mais recentes primeiro). */
export function buscar(lista, q) {
  const termos = termosDaBusca(q);
  return lista
    .map((c, i) => ({ c, i, achado: classificar(c, termos) }))
    .filter((r) => r.achado)
    .sort((a, b) => a.achado.nivel - b.achado.nivel || a.i - b.i)
    .map(({ c, achado }) => ({ c, achado }));
}
