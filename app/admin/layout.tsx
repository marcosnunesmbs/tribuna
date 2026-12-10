import type { Metadata } from 'next';
import { Suspense } from 'react';
import { logado } from '@/lib/admin';
import { contarPendentes } from '@/lib/dados';
import { BotaoEnviar } from '../componentes/BotaoEnviar';
import { Toast } from '../componentes/Toast';
import { sair } from './acoes';
import { NavAdmin } from './NavAdmin';

export const metadata: Metadata = { title: 'Painel', robots: { index: false, follow: false } };

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      {(await logado()) && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-base-content/70 md:hidden">Painel</span>
          <NavAdmin pendentes={await contarPendentes()} />
          <form action={sair}>
            <BotaoEnviar className="btn btn-ghost btn-sm">Sair</BotaoEnviar>
          </form>
        </div>
      )}
      {children}
      <Suspense>
        <Toast />
      </Suspense>
    </div>
  );
}
