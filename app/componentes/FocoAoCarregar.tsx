'use client';
import { useEffect, useRef } from 'react';

// Depois de "Carregar mais" (o número de citações mostradas cresceu sem a página recarregar), leva o
// foco do teclado para a primeira citação nova. Na primeira abertura da página não mexe no foco.
export function FocoAoCarregar({ mostrando }: { mostrando: number }) {
  const antes = useRef<number | null>(null);
  useEffect(() => {
    const anterior = antes.current;
    antes.current = mostrando;
    if (anterior === null || mostrando <= anterior) return;
    document.getElementById(`c-${anterior + 1}`)?.focus({ preventScroll: true });
  }, [mostrando]);
  return null;
}
