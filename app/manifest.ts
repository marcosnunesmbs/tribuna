import type { MetadataRoute } from 'next';
import { DESCRICAO_SITE, NOME_SITE } from '@/lib/site';
import { PAPEL } from '@/lib/og';

// Manifesto do app instalável (PWA). Ícones em app/icones/[arquivo]/route.tsx; o service worker é
// public/sw.js, registrado por app/componentes/RegistrarSW.tsx.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: `${NOME_SITE}: falas do Congresso com fonte oficial`,
    short_name: NOME_SITE,
    description: DESCRICAO_SITE,
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: PAPEL,
    theme_color: '#ffffff',
    categories: ['news', 'politics'],
    icons: [
      { src: '/icones/192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icones/512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icones/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Busca', url: '/busca' },
      { name: 'Temas', url: '/temas' },
      { name: 'Parlamentares', url: '/parlamentares' },
    ],
  };
}
