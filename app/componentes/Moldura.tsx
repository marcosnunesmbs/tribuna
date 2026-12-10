'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { DockPublica, MenuLateral } from './NavPublica';
import { SeletorTema } from './SeletorTema';
import { Simbolo } from './Simbolo';
import { SubirTopo } from './SubirTopo';

// Faixa com as cores das duas Casas.
const Faixa = () => (
  <div className="flex h-1" aria-hidden="true">
    <div className="flex-1 bg-primary" />
    <div className="flex-1 bg-secondary" />
  </div>
);

const Marca = ({ altura, nome = true }: { altura: number; nome?: boolean }) => (
  <Link href="/" className="flex items-center gap-2 font-serif text-2xl font-bold tracking-tight" aria-label="Tribuna, página inicial">
    <Simbolo altura={altura} />
    {nome && 'Tribuna'}
  </Link>
);

// Entrada discreta do painel: só um cadeado apagado, sem texto, fora dos buscadores.
const Cadeado = () => (
  <Link href="/admin/login" prefetch={false} rel="nofollow" aria-label="Painel" title="Painel"
    className="shrink-0 rounded p-1 opacity-40 transition-opacity hover:opacity-100 focus-visible:opacity-100">
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  </Link>
);

const AVISO = 'Projeto independente, sem vínculo com a Câmara ou o Senado.';

// Moldura das páginas. Site: menu à esquerda no computador, coluna central com cabeçalho fixo e a
// marca no meio, coluna da direita (`direita`, do servidor) a partir de xl e barra embaixo no celular.
// Painel (/admin): a moldura simples de antes, com o menu próprio dele.
export function Moldura({ children, direita }: { children: ReactNode; direita: ReactNode }) {
  const caminho = usePathname();
  if (caminho.startsWith('/admin')) {
    return (
      <>
        <Faixa />
        <header className="border-b border-base-300 bg-base-100">
          <nav className="navbar mx-auto max-w-3xl px-4">
            <div className="flex-1"><Marca altura={34} /></div>
            <div className="flex items-center gap-1">
              <Link href="/sobre" className="btn btn-ghost btn-sm">Sobre</Link>
              <SeletorTema />
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto flex max-w-3xl items-start justify-between gap-4 px-4 pb-8 text-sm text-base-content/60">
          <span>{AVISO}</span>
          <Cadeado />
        </footer>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-base-100">
      <div className="mx-auto flex max-w-[1280px] justify-center">
        <aside className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col gap-6 px-2 py-4 md:flex lg:w-64 lg:px-4">
          <div className="px-3 max-lg:flex max-lg:justify-center max-lg:px-0">
            <span className="max-lg:hidden"><Marca altura={34} /></span>
            <span className="lg:hidden"><Marca altura={34} nome={false} /></span>
          </div>
          <MenuLateral />
          <div className="mt-auto flex items-end justify-between gap-2 px-3 text-xs text-base-content/60 max-lg:flex-col max-lg:items-center max-lg:px-0">
            <span className="max-lg:hidden">{AVISO}</span>
            <div className="flex items-center gap-1 max-lg:flex-col">
              <SeletorTema paraCima />
              <Cadeado />
            </div>
          </div>
        </aside>

        <div className="flex min-h-screen w-full min-w-0 max-w-[600px] flex-col border-base-300 md:border-x">
          <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100/90 backdrop-blur">
            <Faixa />
            <div className="relative flex h-14 items-center justify-center px-2">
              <Link href="/sobre" className="btn btn-ghost btn-sm btn-circle absolute left-2 md:hidden" aria-label="Sobre o Tribuna">
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"
                  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
              </Link>
              <Marca altura={30} />
              <div className="absolute right-2 md:hidden"><SeletorTema /></div>
            </div>
          </header>
          <main className="flex-1 px-4 py-4">{children}</main>
          <footer className="flex items-start justify-between gap-4 px-4 pb-6 text-sm text-base-content/60 md:hidden">
            <span>{AVISO}</span>
            <Cadeado />
          </footer>
          <SubirTopo />
        </div>

        <aside className="sticky top-0 hidden h-screen w-80 shrink-0 overflow-y-auto px-6 py-4 xl:block">{direita}</aside>
      </div>
      <DockPublica />
    </div>
  );
}
