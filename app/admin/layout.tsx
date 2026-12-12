import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { logado } from '@/lib/admin';
import { contarPendentes, contarResultadosPendentes } from '@/lib/dados';
import { BotaoEnviar } from '../componentes/BotaoEnviar';
import { Icone } from '../componentes/menu';
import { Faixa, Marca } from '../componentes/Moldura';
import { SeletorTema } from '../componentes/SeletorTema';
import { SubirTopo } from '../componentes/SubirTopo';
import { Toast } from '../componentes/Toast';
import { sair } from './acoes';
import { DockAdmin, MenuAdmin } from './NavAdmin';

export const metadata: Metadata = { title: 'Painel', robots: { index: false, follow: false } };

const SAIR = <><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5M5 12h11" /></>;
const SITE = <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>;

const BotaoSair = ({ compacto = false }: { compacto?: boolean }) => (
  <form action={sair}>
    <BotaoEnviar className={compacto ? 'btn btn-ghost btn-sm btn-circle' : 'btn btn-ghost btn-sm gap-2'}>
      <Icone d={SAIR} />
      <span className={compacto ? 'sr-only' : 'max-lg:sr-only'}>Sair</span>
    </BotaoEnviar>
  </form>
);

// Mesma moldura do site: menu à esquerda no computador, coluna central com bordas e cabeçalho fixo,
// barra embaixo no celular. A coluna é mais larga que a do site (tabelas) e não há coluna da direita.
export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const ok = await logado();
  const [pendentes, resultados] = ok ? await Promise.all([contarPendentes(), contarResultadosPendentes()]) : [0, 0];
  return (
    <div className="min-h-screen bg-base-100">
      <div className="mx-auto flex max-w-[1280px] justify-center">
        {ok && (
          <aside className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col gap-6 px-2 py-4 md:flex lg:w-64 lg:px-4">
            <div className="flex flex-col gap-1 px-3 max-lg:items-center max-lg:px-0">
              <span className="max-lg:hidden"><Marca altura={34} href="/admin" rotulo="Painel do Tribuna" /></span>
              <span className="lg:hidden"><Marca altura={34} nome={false} href="/admin" rotulo="Painel do Tribuna" /></span>
              <span className="text-xs font-semibold uppercase tracking-wider text-base-content/50 max-lg:hidden">Painel</span>
            </div>
            <MenuAdmin pendentes={pendentes} resultados={resultados} />
            <div className="mt-auto flex flex-col gap-1 px-3 max-lg:items-center max-lg:px-0">
              <Link href="/" className="btn btn-ghost btn-sm justify-start gap-2" title="Ver o site">
                <Icone d={SITE} />
                <span className="max-lg:sr-only">Ver o site</span>
              </Link>
              <div className="flex items-center justify-between gap-1 max-lg:flex-col">
                <BotaoSair />
                <SeletorTema paraCima />
              </div>
            </div>
          </aside>
        )}

        <div className="flex min-h-screen w-full min-w-0 max-w-[760px] flex-col border-base-300 md:border-x">
          <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100/90 backdrop-blur">
            <Faixa />
            <div className="relative flex h-14 items-center justify-center px-2">
              {ok && <div className="absolute left-2 md:hidden"><BotaoSair compacto /></div>}
              <div className="flex items-center gap-2">
                <Marca altura={30} nome={false} href={ok ? '/admin' : '/'} rotulo={ok ? 'Painel do Tribuna' : 'Tribuna, página inicial'} />
                <span className="badge badge-ghost badge-sm">Painel</span>
              </div>
              <div className={`absolute right-2 flex items-center ${ok ? 'md:hidden' : ''}`}>
                {ok && (
                  <Link href="/" className="btn btn-ghost btn-sm btn-square" title="Ver o site" aria-label="Ver o site">
                    <Icone d={SITE} />
                  </Link>
                )}
                <SeletorTema />
              </div>
            </div>
          </header>
          <main className="flex-1 px-4 py-4">{children}</main>
          <SubirTopo />
        </div>
      </div>
      {ok && <DockAdmin pendentes={pendentes} resultados={resultados} />}
      <Suspense>
        <Toast />
      </Suspense>
    </div>
  );
}
