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
 * @param {(rede: Rede) => string} link @param {(rede: Rede, link: string) => string} textoDe
 */
function montarLinks(link, textoDe) {
  const e = encodeURIComponent;
  const texto = (/** @type {Rede} */ rede) => textoDe(rede, link(rede));
  return {
    wa: `https://wa.me/?text=${e(`${texto('wa')}

${link('wa')}`)}`,
    tg: `https://t.me/share/url?url=${e(link('tg'))}&text=${e(texto('tg'))}`,
    x: `https://x.com/intent/post?text=${e(texto('x'))}&url=${e(link('x'))}`,
    bs: `https://bsky.app/intent/compose?text=${e(`${texto('bs')}
${link('bs')}`)}`,
    fb: `https://www.facebook.com/sharer/sharer.php?u=${e(link('fb'))}`,
    nativo: { text: texto('nt'), url: link('nt') },
    copiar: link('cp'),
  };
}

/** @param {CitacaoCompartilhada} c @param {string} site */
export const linksDeCompartilhamento = (c, site) =>
  montarLinks((rede) => linkCompartilhado(site, c.id, rede), (rede, link) => textoCompartilhado(c, rede, link));

// ---------- Resultado de votação ----------

/**
 * @typedef {{ caminho: string, titulo: string, sigla: string, numero: number, ano: number,
 *   casa: 'camara' | 'senado', aprovada: boolean | null, sim: number, nao: number }} ResultadoCompartilhado
 */

/** @param {string} site @param {string} caminho "/projeto/pec-26-2026/votacao/camara-123" @param {Rede} rede */
export const linkDoCaminho = (site, caminho, rede) => `${site.replace(/\/$/, '')}${caminho}?de=${rede}`;

/** Câmara aprova a PEC 26/2026: 380 a 110 */
// Votação simbólica (sem placar): só o título.
const placarTexto = (/** @type {ResultadoCompartilhado} */ r) => (r.sim + r.nao > 0 ? `: ${r.sim} a ${r.nao}` : '');
export const textoResultado = (/** @type {ResultadoCompartilhado} */ r) => `${r.titulo}${placarTexto(r)}`;

/** PEC 26/2026 aprovada na Câmara: 380 a 110 */
export function textoResultadoCurto(/** @type {ResultadoCompartilhado} */ r) {
  const fem = r.sigla === 'PEC' || r.sigla === 'MPV';
  const res = r.aprovada == null ? 'votad' : r.aprovada ? 'aprovad' : 'rejeitad';
  return `${r.sigla} ${r.numero}/${r.ano} ${res}${fem ? 'a' : 'o'} ${r.casa === 'camara' ? 'na Câmara' : 'no Senado'}${placarTexto(r)}`;
}

/** Mesma regra das citações: X e Bluesky caem na forma curta quando o texto não cabe. */
export function textoResultadoCompartilhado(/** @type {ResultadoCompartilhado} */ r, /** @type {Rede} */ rede, /** @type {string} */ link) {
  if (rede === 'fb' || rede === 'cp') return '';
  const completo = textoResultado(r);
  if (rede === 'x') return contarCaracteres(completo) + 1 + LINK_NO_X <= LIMITE_X ? completo : textoResultadoCurto(r);
  if (rede === 'bs') return contarCaracteres(completo) + 1 + contarCaracteres(link) <= LIMITE_BLUESKY ? completo : textoResultadoCurto(r);
  return completo;
}

/** @param {ResultadoCompartilhado} r @param {string} site */
export const linksDoResultado = (r, site) =>
  montarLinks((rede) => linkDoCaminho(site, r.caminho, rede), (rede, link) => textoResultadoCompartilhado(r, rede, link));

// ---------- Páginas (parlamentar, projeto) ----------

/**
 * @typedef {{ caminho: string, texto: string, curto: string }} PaginaCompartilhada
 * `texto`: a frase completa; `curto`: a que vai no X e no Bluesky quando a completa não cabe.
 */

/** Mesma regra das citações: X e Bluesky caem na forma curta quando o texto não cabe. */
export function textoDaPagina(/** @type {PaginaCompartilhada} */ p, /** @type {Rede} */ rede, /** @type {string} */ link) {
  if (rede === 'fb' || rede === 'cp') return '';
  if (rede === 'x') return contarCaracteres(p.texto) + 1 + LINK_NO_X <= LIMITE_X ? p.texto : p.curto;
  if (rede === 'bs') return contarCaracteres(p.texto) + 1 + contarCaracteres(link) <= LIMITE_BLUESKY ? p.texto : p.curto;
  return p.texto;
}

/** @param {PaginaCompartilhada} p @param {string} site */
export const linksDaPagina = (p, site) =>
  montarLinks((rede) => linkDoCaminho(site, p.caminho, rede), (rede, link) => textoDaPagina(p, rede, link));
