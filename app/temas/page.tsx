import type { Metadata } from 'next';
import Link from 'next/link';
import { carregar } from '@/lib/dados';
import { contarPorTema, faixaDaNuvem } from '@/lib/indices.mjs';
import { urlTema } from '@/lib/site';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Temas',
  description: 'Os temas acompanhados no Tribuna, do mais falado ao menos falado no Congresso.',
  alternates: { canonical: '/temas' },
};

// Tamanhos fixos escritos por extenso (classe montada por variável não é gerada pelo Tailwind).
const TAMANHOS = ['text-sm', 'text-base', 'text-xl', 'text-3xl'] as const;

export default async function Temas() {
  const { citacoes, temas } = await carregar();
  const contagem = contarPorTema(citacoes);
  // Só temas ativos com citação publicada; desativados mantêm a página, mas saem da nuvem.
  const nuvem = temas
    .filter((t) => t.ativo && (contagem.get(t.slug) ?? 0) > 0)
    .map((t) => ({ ...t, n: contagem.get(t.slug) as number }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const ns = nuvem.map((t) => t.n);
  const min = Math.min(...ns);
  const max = Math.max(...ns);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-2xl font-bold">Temas</h1>
      {nuvem.length === 0 ? (
        <div role="alert" className="alert alert-soft">Nenhuma citação publicada ainda.</div>
      ) : (
        <>
          <p className="text-sm text-base-content/70">
            Quanto maior o nome, mais citações publicadas sobre o tema. Toque para ver as falas.
          </p>
          <ul className="card flex-row flex-wrap items-baseline justify-center gap-x-5 gap-y-3 border border-base-300 bg-base-100 p-5">
            {nuvem.map((t) => (
              <li key={t.slug}>
                <Link href={urlTema(t.slug)}
                  className={`link link-hover font-serif font-semibold leading-tight ${TAMANHOS[faixaDaNuvem(t.n, min, max)]}`}>
                  {t.nome}
                </Link>{' '}
                <span className="text-xs tabular-nums text-base-content/60" aria-label={`${t.n} ${t.n === 1 ? 'citação' : 'citações'}`}>
                  {t.n}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
