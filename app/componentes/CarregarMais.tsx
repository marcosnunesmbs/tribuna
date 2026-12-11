'use client';
import Link, { useLinkStatus } from 'next/link';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Carregando, ListaEsqueleto } from './Esqueletos';

// "Carregar mais" do feed: um link comum (`?mostrar=N`, funciona sem JavaScript). Mudar só o parâmetro
// não dispara o `loading.tsx` da rota, então, enquanto as citações novas não chegam, o botão mostra
// "Carregando…" e cartões-esqueleto aparecem logo abaixo do último cartão (`useLinkStatus`, que só
// funciona dentro do `Link`; o esqueleto vai para fora dele por portal).
export function CarregarMais({ href }: { href: string }) {
  const [alvo, setAlvo] = useState<HTMLDivElement | null>(null);
  return (
    <>
      {/* -mt-4 encosta o esqueleto no último cartão (a coluna do feed tem gap-4); vazio, some. */}
      <div ref={setAlvo} className="-mt-4 empty:hidden" />
      <Link href={href} scroll={false} replace className="btn self-center">
        <Estado alvo={alvo} />
      </Link>
    </>
  );
}

function Estado({ alvo }: { alvo: HTMLDivElement | null }) {
  const { pending } = useLinkStatus();
  if (!pending) return <>Carregar mais</>;
  return (
    <>
      <span className="loading loading-spinner loading-sm" aria-hidden="true" />
      Carregando…
      {alvo && createPortal(
        <Carregando rotulo="Carregando mais citações…">
          <ListaEsqueleto n={2} borda={false} />
        </Carregando>,
        alvo,
      )}
    </>
  );
}
