import type { Metadata } from 'next';
import Link from 'next/link';
import { carregar } from '@/lib/dados';
import { contarPorPartido } from '@/lib/indices.mjs';
import { urlPartido } from '@/lib/site';
import { LogoPartido } from '../componentes/LogoPartido';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Partidos',
  description: 'Partidos com falas publicadas no Tribuna. Escolha um para ver as citações dos parlamentares dele.',
  alternates: { canonical: '/partidos' },
};

// Só partidos com citação publicada (sem isso a página do partido dá 404), pela filiação da época da fala.
export default async function Partidos() {
  const { citacoes } = await carregar();
  const partidos = contarPorPartido(citacoes) as { sigla: string; citacoes: number; parlamentares: number }[];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-2xl font-bold">Partidos</h1>
      {partidos.length === 0 ? (
        <div role="alert" className="alert alert-soft">Nenhuma citação publicada ainda.</div>
      ) : (
        <p className="text-sm text-base-content/70">
          {partidos.length} {partidos.length === 1 ? 'partido' : 'partidos'} com citação publicada
        </p>
      )}
      <ul className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4">
        {partidos.map((p) => (
          <li key={p.sigla}>
            <Link href={urlPartido(p.sigla)}
              className="group flex flex-col items-center gap-2 rounded-box p-2 text-center transition-colors hover:bg-base-200"
              title={`${p.citacoes} ${p.citacoes === 1 ? 'citação' : 'citações'} de ${p.parlamentares} ${p.parlamentares === 1 ? 'parlamentar' : 'parlamentares'}`}>
              <span className="rounded-full ring-primary ring-offset-2 ring-offset-base-100 transition group-hover:ring-2">
                <LogoPartido sigla={p.sigla} tamanho={72} />
              </span>
              <span className="font-semibold leading-tight">{p.sigla}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
