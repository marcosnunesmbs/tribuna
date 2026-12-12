'use client';
import Link, { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { AbaEsqueleto } from '../../componentes/Esqueletos';

// Abas do painel (/admin/robo, /admin/projetos): links que só trocam ?aba= na mesma rota, então o `loading.tsx` não aparece.
// Enquanto a aba nova não chega, a aba clicada mostra um spinner e o conteúdo atual dá lugar a um
// esqueleto. `useLinkStatus` só funciona dentro do Link: ele marca o link com `data-carregando`, e o
// resto é CSS (`group-has-*`), sem estado.
export function Abas({ abas, ativa, children, base = '/admin/robo', rotulo = 'Seções do robô' }: {
  abas: readonly (readonly [string, string])[]; ativa: string; children: ReactNode; base?: string; rotulo?: string;
}) {
  return (
    <div className="group/abas flex flex-col gap-4">
      <div role="tablist" aria-label={rotulo} className="tabs tabs-border -mx-4 flex-nowrap overflow-x-auto border-b border-base-300 px-2">
        {abas.map(([id, rotulo]) => (
          <Link key={id} href={`${base}?aba=${id}`} role="tab" aria-selected={id === ativa}
            className={`tab shrink-0 gap-1.5 ${id === ativa ? 'tab-active' : ''}`}>
            <Pendente />
            {rotulo}
          </Link>
        ))}
      </div>
      <div className="group-has-[[data-carregando]]/abas:hidden">{children}</div>
      <div className="hidden group-has-[[data-carregando]]/abas:block">
        <AbaEsqueleto />
      </div>
    </div>
  );
}

function Pendente() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span data-carregando className="loading loading-spinner loading-xs" aria-hidden="true" />;
}
