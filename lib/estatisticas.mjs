// Regras da contagem anônima (funções puras, testadas em estatisticas.test.mjs).
// Grava-se só o total por dia, evento, página, alvo e canal: nada que identifique o visitante.

export const EVENTOS = /** @type {const} */ (['abertura', 'compartilhamento', 'previa']);
export const PAGINAS = /** @type {const} */ (['citacao', 'parlamentar', 'tema', 'partido', 'uf', 'projeto', 'votacao']);
/** Páginas com botão de compartilhar: a citação e a votação (cartão do resultado no feed). */
export const PAGINAS_COMPARTILHAR = /** @type {const} */ (['citacao', 'votacao', 'projeto', 'parlamentar']);

// Redes do botão de compartilhar (também são a marca ?de= dos links).
export const REDES_COMPARTILHAR = /** @type {const} */ (['wa', 'tg', 'x', 'bs', 'fb', 'nt', 'cp']);
// Origem de uma abertura: a marca ?de= ou, sem ela, de onde o visitante veio.
export const ORIGENS = /** @type {const} */ ([...REDES_COMPARTILHAR, 'stories', 'busca', 'interna', 'outro', 'direto']);

/** Canais válidos de cada evento. */
export const CANAIS = {
  abertura: ORIGENS,
  compartilhamento: [...REDES_COMPARTILHAR, 'imagem'],
  previa: ['wa', 'tg', 'x', 'bs', 'fb'],
};

export const NOME_CANAL = {
  wa: 'WhatsApp', tg: 'Telegram', x: 'X', bs: 'Bluesky', fb: 'Facebook', nt: 'Menu do celular',
  cp: 'Link copiado', imagem: 'Imagem baixada', busca: 'Busca', interna: 'Dentro do Tribuna',
  outro: 'Outro site', direto: 'Direto', stories: 'Stories',
};

// Robôs: buscadores, prévias de redes, navegadores automatizados. Eventos deles não contam.
export const ehRobo = (/** @type {string} */ ua) =>
  !ua || /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|whatsapp|cardyb|embedly|lighthouse/i.test(ua);

/**
 * Rede cujo robô de prévia buscou a imagem do card, ou null. O do Telegram se diz "like TwitterBot":
 * por isso vem antes do X.
 * @param {string} ua
 */
export function redeDaPrevia(ua) {
  if (!ua) return null;
  if (/TelegramBot/i.test(ua)) return 'tg';
  if (/WhatsApp/i.test(ua)) return 'wa';
  if (/Twitterbot/i.test(ua)) return 'x';
  if (/facebookexternalhit|Facebot/i.test(ua)) return 'fb';
  if (/Bluesky|Cardyb/i.test(ua)) return 'bs';
  return null;
}

/**
 * Origem de uma abertura sem ?de=, só pelo endereço de onde o visitante veio. Roda no navegador:
 * ao servidor vai apenas o rótulo, nunca o endereço.
 * @param {string} referrer @param {string} hostAtual
 */
export function origemPeloReferrer(referrer, hostAtual) {
  if (!referrer) return 'direto';
  let host;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return 'outro';
  }
  const de = (/** @type {string[]} */ ...dominios) => dominios.some((d) => host === d || host.endsWith(`.${d}`));
  if (host === hostAtual.toLowerCase().replace(/:\d+$/, '')) return 'interna';
  if (/(^|\.)google\.[a-z.]+$/.test(host) || de('bing.com', 'duckduckgo.com', 'search.yahoo.com', 'ecosia.org', 'search.brave.com')) return 'busca';
  if (de('t.co', 'x.com', 'twitter.com')) return 'x';
  if (de('bsky.app', 'bsky.social')) return 'bs';
  if (de('facebook.com', 'fb.com', 'm.facebook.com', 'l.facebook.com')) return 'fb';
  if (de('t.me', 'telegram.org', 'web.telegram.org')) return 'tg';
  if (de('whatsapp.com', 'wa.me')) return 'wa';
  return 'outro';
}

/** Canal da abertura: a marca ?de= conhecida vence; senão, o referrer. */
export const canalDaAbertura = (/** @type {string|null} */ de, /** @type {string} */ referrer, /** @type {string} */ host) =>
  de && /** @type {readonly string[]} */ (REDES_COMPARTILHAR).includes(de) ? de : origemPeloReferrer(referrer, host);

/**
 * Valida o corpo enviado pelo navegador contra listas fechadas. Devolve o evento limpo ou null.
 * @param {unknown} corpo
 */
export function validarEvento(corpo) {
  if (!corpo || typeof corpo !== 'object') return null;
  const { evento, pagina, alvo, canal } = /** @type {Record<string, unknown>} */ (corpo);
  if (evento !== 'abertura' && evento !== 'compartilhamento') return null; // prévia só pelo servidor
  if (typeof pagina !== 'string' || !(/** @type {readonly string[]} */ (PAGINAS)).includes(pagina)) return null;
  if (evento === 'compartilhamento' && !(/** @type {readonly string[]} */ (PAGINAS_COMPARTILHAR)).includes(pagina)) return null;
  if (typeof canal !== 'string' || !(/** @type {readonly string[]} */ (CANAIS[evento])).includes(canal)) return null;
  if (typeof alvo !== 'string' || alvo.length > 80 || !/^[a-z0-9:_-]+$/i.test(alvo)) return null;
  return { evento, pagina, alvo, canal };
}

/**
 * Freio em memória: a mesma chave conta no máximo uma vez por janela. Nada é gravado em disco;
 * as chaves vencidas são apagadas a cada passagem.
 * @param {number} janelaMs
 */
export function criarFreio(janelaMs = 60_000) {
  /** @type {Map<string, number>} */
  const vistos = new Map();
  let limpeza = 0;
  return {
    /** @param {string} chave @param {number} [agora] */
    permitir(chave, agora = Date.now()) {
      if (agora - limpeza > janelaMs) {
        for (const [k, t] of vistos) if (agora - t >= janelaMs) vistos.delete(k);
        limpeza = agora;
      }
      const ultimo = vistos.get(chave);
      if (ultimo != null && agora - ultimo < janelaMs) return false;
      vistos.set(chave, agora);
      return true;
    },
    tamanho: () => vistos.size,
  };
}

/** Dia no horário de Brasília (AAAA-MM-DD), a mesma referência das falas. */
export const diaEmBrasilia = (/** @type {Date} */ d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/** Variação percentual arredondada; null quando o período anterior é zero. */
export const variacao = (/** @type {number} */ atual, /** @type {number} */ anterior) =>
  anterior > 0 ? Math.round(((atual - anterior) / anterior) * 100) : null;
