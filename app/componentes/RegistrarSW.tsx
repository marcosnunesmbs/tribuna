'use client';

import { useEffect } from 'react';

// Registra o service worker do PWA (public/sw.js). Só em produção: no `npm run dev` o cache atrapalharia.
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
  }, []);
  return null;
}
