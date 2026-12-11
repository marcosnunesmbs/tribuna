// Service worker do Tribuna (PWA). Escrito à mão, sem biblioteca: o projeto usa Turbopack.
// - Arquivos do build (/_next/static, com hash no nome, inclusive fontes) e ícones do app: do aparelho primeiro.
// - Páginas: sempre da rede primeiro; a última versão de cada uma fica guardada para abrir sem internet.
//   Sem rede e sem cópia, /offline.html.
// - /admin e /api nunca passam pelo cache. Nada do visitante é enviado a lugar nenhum.
// Mudou a lógica deste arquivo? Suba VERSAO: o activate apaga os caches antigos.
const VERSAO = 1;
const ESTATICOS = `tribuna-estaticos-v${VERSAO}`;
const PAGINAS = `tribuna-paginas-v${VERSAO}`;
const MAX_PAGINAS = 50;
const OFFLINE = '/offline.html';
const PRE_CACHE = [OFFLINE, '/icones/192.png'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(ESTATICOS).then((cache) => cache.addAll(PRE_CACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('tribuna-') && n !== ESTATICOS && n !== PAGINAS).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

function fora(url) {
  return url.pathname.startsWith('/admin') || url.pathname.startsWith('/api');
}

async function aparar(nome, max) {
  const cache = await caches.open(nome);
  const chaves = await cache.keys();
  // keys() vem na ordem de inserção: sai a mais antiga.
  for (let i = 0; i < chaves.length - max; i++) await cache.delete(chaves[i]);
}

async function doAparelhoPrimeiro(pedido) {
  const guardada = await caches.match(pedido);
  if (guardada) return guardada;
  const resposta = await fetch(pedido);
  if (resposta.ok) {
    const copia = resposta.clone();
    caches.open(ESTATICOS).then((cache) => cache.put(pedido, copia));
  }
  return resposta;
}

async function daRedePrimeiro(pedido) {
  try {
    const resposta = await fetch(pedido);
    if (resposta.ok && resposta.type === 'basic') {
      const copia = resposta.clone();
      caches
        .open(PAGINAS)
        .then((cache) => cache.delete(pedido).then(() => cache.put(pedido, copia)))
        .then(() => aparar(PAGINAS, MAX_PAGINAS));
    }
    return resposta;
  } catch {
    return (await caches.match(pedido, { cacheName: PAGINAS })) ?? (await caches.match(OFFLINE));
  }
}

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icones/')) {
    evento.respondWith(doAparelhoPrimeiro(pedido));
    return;
  }
  if (pedido.mode === 'navigate') {
    if (fora(url)) {
      evento.respondWith(fetch(pedido).catch(() => caches.match(OFFLINE)));
      return;
    }
    evento.respondWith(daRedePrimeiro(pedido));
  }
  // O resto (dados das navegações internas, imagens, /api) segue direto para a rede.
});
