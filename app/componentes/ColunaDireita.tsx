import Link from 'next/link';
import { carregar } from '@/lib/dados';
import { temasEmAlta } from '@/lib/indices.mjs';
import { urlTema } from '@/lib/site';

// Coluna da direita no computador largo: busca rápida e os temas mais citados nos últimos 30 dias.
export async function ColunaDireita() {
  const { citacoes, temas } = await carregar();
  const ativos = new Map(temas.filter((t) => t.ativo).map((t) => [t.slug, t.nome]));
  const alta = temasEmAlta(citacoes, Date.now(), { limite: Infinity }).filter(([slug]) => ativos.has(slug)).slice(0, 10);
  return (
    <div className="flex flex-col gap-4">
      <form action="/busca" role="search">
        <label className="input w-full rounded-full border-base-300 bg-base-200">
          <svg viewBox="0 0 24 24" className="size-4 opacity-60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input type="search" name="q" placeholder="Buscar palavra ou nome" aria-label="Buscar" />
        </label>
      </form>
      {alta.length > 0 && (
        <section className="rounded-box border border-base-300 p-4" aria-labelledby="em-alta">
          <h2 id="em-alta" className="mb-2 flex items-center gap-2 font-bold">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>
            Temas em alta
          </h2>
          <ol className="flex flex-col gap-1.5 text-sm">
            {alta.map(([slug, n], i) => (
              <li key={slug} className="flex gap-2">
                <span className="w-5 shrink-0 text-right tabular-nums text-base-content/50">{i + 1}.</span>
                <Link href={urlTema(slug)} className="link link-hover min-w-0 flex-1">{ativos.get(slug)}</Link>
                <span className="tabular-nums text-base-content/50" aria-label={`${n} ${n === 1 ? 'citação' : 'citações'}`}>{n}</span>
              </li>
            ))}
          </ol>
          <Link href="/temas" className="link link-primary mt-3 inline-block text-sm">Ver todos os temas</Link>
        </section>
      )}
      <p className="text-xs text-base-content/60">
        <Link href="/sobre" className="link link-hover">Sobre o Tribuna</Link> · Projeto independente, sem vínculo com
        a Câmara ou o Senado.
      </p>
    </div>
  );
}
