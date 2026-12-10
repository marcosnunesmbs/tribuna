// Textos e links de compartilhamento por rede. Funções puras (testadas em compartilhar.test.mjs).
// Regra: o trecho vai inteiro e literal ou não vai. Nunca é cortado nem termina em reticências.

/** @typedef {'wa' | 'tg' | 'x' | 'bs' | 'fb' | 'nt' | 'cp'} Rede */
/**
 * @typedef {{ id: string, trecho: string, parlamentar: string, partido: string, uf: string,
 *   casa: 'camara' | 'senado', data: string }} CitacaoCompartilhada
 */

// Marca de origem que vai em ?de= (wa = WhatsApp, nt = compartilhamento nativo, cp = link copiado).
export const REDES = /** @type {const} */ (['wa', 'tg', 'x', 'bs', 'fb', 'nt', 'cp']);

export const LIMITE_X = 280;
export const LINK_NO_X = 23; // o X conta todo link como 23 caracteres
export const LIMITE_BLUESKY = 300; // o Bluesky conta o link inteiro

const segmentador = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });
// Caracteres como a pessoa vê: "é" composto ou um emoji contam 1.
export const contarCaracteres = (/** @type {string} */ s) => [...segmentador.segment(s)].length;

/** @param {string} site @param {string} id @param {Rede} rede */
export const linkCompartilhado = (site, id, rede) => `${site.replace(/\/$/, '')}/citacao/${encodeURIComponent(id)}?de=${rede}`;

const data = (/** @type {string} */ d) => d.slice(0, 10).split('-').reverse().join('/');
const autor = (/** @type {CitacaoCompartilhada} */ c) => `${c.parlamentar} (${c.partido}-${c.uf})`;

/** “trecho” — Nome (PT-SP), Câmara, 08/12/2026 */
export const textoCompleto = (/** @type {CitacaoCompartilhada} */ c) =>
  `“${c.trecho}” — ${autor(c)}, ${c.casa === 'camara' ? 'Câmara' : 'Senado'}, ${data(c.data)}`;

/** Nome (PT-SP) na Câmara, 08/12/2026: */
export const textoCurto = (/** @type {CitacaoCompartilhada} */ c) =>
  `${autor(c)} ${c.casa === 'camara' ? 'na Câmara' : 'no Senado'}, ${data(c.data)}:`;

/**
 * Texto que vai para a rede, sem o link (cada rede recebe o link do seu jeito).
 * @param {CitacaoCompartilhada} c @param {Rede} rede @param {string} link
 */
export function textoCompartilhado(c, rede, link) {
  if (rede === 'fb' || rede === 'cp') return '';
  const completo = textoCompleto(c);
  if (rede === 'x') return contarCaracteres(completo) + 1 + LINK_NO_X <= LIMITE_X ? completo : textoCurto(c);
  if (rede === 'bs') return contarCaracteres(completo) + 1 + contarCaracteres(link) <= LIMITE_BLUESKY ? completo : textoCurto(c);
  return completo;
}

/**
 * Endereços de intenção de cada rede (links comuns, sem script de terceiros) e os dados do
 * compartilhamento nativo e do "Copiar link".
 * @param {CitacaoCompartilhada} c @param {string} site
 */
export function linksDeCompartilhamento(c, site) {
  const e = encodeURIComponent;
  const link = (/** @type {Rede} */ rede) => linkCompartilhado(site, c.id, rede);
  const texto = (/** @type {Rede} */ rede) => textoCompartilhado(c, rede, link(rede));
  return {
    wa: `https://wa.me/?text=${e(`${texto('wa')}\n\n${link('wa')}`)}`,
    tg: `https://t.me/share/url?url=${e(link('tg'))}&text=${e(texto('tg'))}`,
    x: `https://x.com/intent/post?text=${e(texto('x'))}&url=${e(link('x'))}`,
    bs: `https://bsky.app/intent/compose?text=${e(`${texto('bs')}\n${link('bs')}`)}`,
    fb: `https://www.facebook.com/sharer/sharer.php?u=${e(link('fb'))}`,
    nativo: { text: texto('nt'), url: link('nt') },
    copiar: link('cp'),
  };
}
