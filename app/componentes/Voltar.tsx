'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

// Navegação dentro do site nesta aba. Variável do módulo: sobrevive às trocas de página do Next
// (a moldura não é recriada) e zera num recarregamento, quando não dá mais para confiar no histórico.
let navegouNoSite = false;

/** Chamado pela moldura: marca quando o visitante troca de página sem sair do site. */
export function useRegistrarNavegacao() {
  const caminho = usePathname();
  const primeiro = useRef(caminho);
  useEffect(() => {
    if (caminho !== primeiro.current) navegouNoSite = true;
  }, [caminho]);
}

/**
 * Volta para onde o visitante estava (busca, perfil, tema...). Se a página foi aberta direto
 * (link compartilhado, nova aba), não há para onde voltar no site: vai para o feed.
 * Sem JavaScript, é um link comum para o feed.
 */
export function Voltar({ className = '' }: { className?: string }) {
  const router = useRouter();
  const doSite = () => navegouNoSite
    || (typeof document !== 'undefined' && document.referrer.startsWith(`${location.origin}/`));
  return (
    <Link href="/" className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !doSite()) return;
        e.preventDefault();
        router.back();
      }}>
      ← Voltar
    </Link>
  );
}
