'use client';
// Lista de citações vistas neste navegador (localStorage, chave tribuna:vistos). Nunca vai ao
// servidor. Sem armazenamento (aba anônima restrita), vale só enquanto a página estiver aberta.
// As regras ficam em lib/vistos.mjs; aqui só se lê, grava e avisa quem está ouvindo.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { CHAVE_VISTOS, SEGUNDOS_PARA_VISTO, lerVistos, marcarVisto } from '@/lib/vistos.mjs';

const EVENTO = 'tribuna:vistos';
let memoria: Record<string, number> | null = null; // cópia da página (e o que vale sem armazenamento)

function ler(): Record<string, number> {
  if (memoria) return memoria;
  try {
    memoria = lerVistos(localStorage.getItem(CHAVE_VISTOS));
  } catch {
    memoria = {};
  }
  return memoria;
}

export function marcarComoVista(id: string) {
  const atual = ler();
  const novo = marcarVisto(atual, id, Date.now());
  if (novo === atual) return;
  memoria = novo;
  try {
    localStorage.setItem(CHAVE_VISTOS, JSON.stringify(novo));
  } catch {
    // Sem armazenamento: fica só na memória desta página.
  }
  window.dispatchEvent(new Event(EVENTO));
}

function ouvir(avisar: () => void) {
  const daOutraAba = (e: StorageEvent) => {
    if (e.key !== CHAVE_VISTOS && e.key !== null) return;
    memoria = null; // relê na próxima leitura
    avisar();
  };
  window.addEventListener(EVENTO, avisar);
  window.addEventListener('storage', daOutraAba);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener('storage', daOutraAba);
  };
}

// null no servidor e na hidratação: quem usa só desenha depois de montar no navegador.
export const useVistos = () => useSyncExternalStore(ouvir, ler, () => null);

// Cartão do feed: conta como visto depois de 2 s com pelo menos 60% na tela.
export function ObservarVisto({ id, children }: { id: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window) || id in ler()) return;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const obs = new IntersectionObserver(
      ([e]) => {
        clearTimeout(espera);
        // Cartão mais alto que a tela nunca chega a 60% visível: aí vale ocupar 60% da tela.
        const tela = e.rootBounds?.height ?? window.innerHeight;
        const naTela = e.intersectionRatio >= 0.6 || e.intersectionRect.height >= tela * 0.6;
        if (naTela) espera = setTimeout(() => {
          marcarComoVista(id);
          obs.disconnect();
        }, SEGUNDOS_PARA_VISTO * 1000);
      },
      { threshold: [0, 0.25, 0.5, 0.6, 0.75, 1] },
    );
    obs.observe(el);
    return () => {
      clearTimeout(espera);
      obs.disconnect();
    };
  }, [id]);
  return <div ref={ref}>{children}</div>;
}

// Página da citação: abrir já conta como visto.
export function MarcarVistaAoAbrir({ id }: { id: string }) {
  useEffect(() => marcarComoVista(id), [id]);
  return null;
}
