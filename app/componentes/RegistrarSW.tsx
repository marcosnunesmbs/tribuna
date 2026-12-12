'use client';

import { useEffect } from 'react';

// Registra o service worker do PWA (public/sw.js). Só em produção: no `npm run dev` o cache atrapalharia.
// No dev, remove o que tiver ficado de um `npm start` no mesmo endereço: o sw.js serve /_next/static do
// aparelho primeiro, e os nomes dos arquivos do Turbopack no dev não mudam com o conteúdo, então o navegador
// rodaria o JavaScript antigo (erro de hidratação). Recarrega uma vez, se a página estava sob o service worker.
export function RegistrarSW() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
      return;
    }
    void (async () => {
      const registros = await navigator.serviceWorker.getRegistrations();
      if (!registros.length) return;
      await Promise.all(registros.map((r) => r.unregister()));
      const nomes = await caches.keys();
      await Promise.all(nomes.filter((n) => n.startsWith('tribuna-')).map((n) => caches.delete(n)));
      if (navigator.serviceWorker.controller && !sessionStorage.getItem('tribuna:sw-removido')) {
        sessionStorage.setItem('tribuna:sw-removido', '1');
        location.reload();
      }
    })().catch(() => {});
  }, []);
  return null;
}
