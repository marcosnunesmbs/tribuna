import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Tailwind 4 (base do daisyUI) processado pelo Turbopack.
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
  },
  // Fotos oficiais dos parlamentares (app/componentes/Avatar.tsx). Passam pelo otimizador do Next:
  // o visitante não acessa os sites das Casas e a imagem chega já reduzida.
  // O Senado redireciona www.senado.leg.br -> legis.senado.leg.br.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'www.camara.leg.br', pathname: '/internet/deputado/bandep/**' },
      { protocol: 'https', hostname: 'www.senado.leg.br', pathname: '/senadores/img/fotos-oficiais/**' },
      { protocol: 'https', hostname: 'legis.senado.leg.br', pathname: '/senadores/fotos-oficiais/**' },
    ],
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
  // Service worker do PWA: o navegador sempre confere se há versão nova.
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
};

export default nextConfig;
