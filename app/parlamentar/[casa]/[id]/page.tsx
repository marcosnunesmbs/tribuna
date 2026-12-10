import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { carregarTemas, nomeCasa } from '@/lib/dados';
import { OG_BASE, urlPartido, urlUf } from '@/lib/site';
import { peloEstado } from '@/lib/ufs';
import { Card } from '../../../Card';
import { Avatar } from '../../../componentes/Avatar';
import { JsonLd, pessoa } from '../../../componentes/JsonLd';
import { ContarAbertura } from '../../../componentes/ContarAbertura';
import { Paginacao, paginaPedida } from '../../../componentes/Paginacao';
import { cargo, carregarParlamentar, temasMaisCitados } from './carregar';

export const dynamic = 'force-dynamic';
const POR_PAGINA = 20;

type Props = {
  params: Promise<{ casa: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { casa, id } = await params;
  const { parlamentar: p, citacoes, url } = await carregarParlamentar(casa, id);
  const title = `${p.nome} (${p.partido}-${p.uf}): falas no Congresso`;
  const description = `${cargo(p.casa)} ${peloEstado(p.uf)}, ${nomeCasa(p.casa)}. ${citacoes.length} ${
    citacoes.length === 1 ? 'citação literal' : 'citações literais'} com link para a fonte oficial.`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...OG_BASE, type: 'profile', url, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PaginaParlamentar({ params, searchParams }: Props) {
  const [{ casa, id }, sp] = await Promise.all([params, searchParams]);
  const { parlamentar: p, citacoes, url } = await carregarParlamentar(casa, id);
  const tema = texto(sp.tema);
  // Endereço sem nome ou com nome antigo: manda para o canônico, mantendo filtro e página.
  if (`/parlamentar/${casa}/${decodeURIComponent(id)}` !== url) {
    const resto = new URLSearchParams(Object.entries({ tema, pagina: texto(sp.pagina) }).filter(([, v]) => v) as [string, string][]);
    permanentRedirect(resto.size ? `${url}?${resto}` : url);
  }

  const temas = await carregarTemas();
  const nomeTema = (slug: string) => temas.find((t) => t.slug === slug)?.nome ?? slug;
  const porTema = temasMaisCitados(citacoes);
  const lista = tema ? citacoes.filter((c) => c.temas.includes(tema)) : citacoes;
  const { pagina, paginas } = paginaPedida(texto(sp.pagina), lista.length, POR_PAGINA);
  const link = (o: { tema?: string; pagina?: number }) => {
    const q = new URLSearchParams();
    if (o.tema) q.set('tema', o.tema);
    if (o.pagina && o.pagina > 1) q.set('pagina', String(o.pagina));
    return q.size ? `${url}?${q}` : url;
  };

  return (
    <div className="flex flex-col gap-4">
      <JsonLd dados={pessoa(p)} />
      <ContarAbertura pagina="parlamentar" alvo={`${p.casa}:${p.id}`} />
      <header className="card border border-base-300 bg-base-100">
        <div className="card-body flex-row flex-wrap items-center gap-5">
          <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={96} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="font-serif text-3xl font-bold leading-tight">{p.nome}</h1>
            <p className="text-base-content/70">
              {cargo(p.casa)} ·{' '}
              <Link href={urlPartido(p.partido)} className="link link-hover">{p.partido}</Link>-
              <Link href={urlUf(p.uf)} className="link link-hover">{p.uf}</Link> ·{' '}
              <span className={`badge badge-sm ${p.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(p.casa)}</span>
            </p>
            <p className="text-sm text-base-content/70">
              <strong className="text-base-content">{citacoes.length}</strong>{' '}
              {citacoes.length === 1 ? 'citação publicada' : 'citações publicadas'}, palavra por palavra, com link para a fonte oficial.
            </p>
          </div>
        </div>
      </header>

      {porTema.length > 0 && (
        <nav aria-label="Temas" className="flex flex-wrap items-center gap-2">
          <Link href={link({})} className={`badge ${!tema ? 'badge-neutral' : 'badge-outline'}`}>Todos ({citacoes.length})</Link>
          {porTema.map(([slug, n]) => (
            <Link key={slug} href={link({ tema: slug })} aria-current={tema === slug ? 'page' : undefined}
              className={`badge ${tema === slug ? 'badge-primary' : 'badge-outline hover:badge-primary'}`}>
              {nomeTema(slug)} ({n})
            </Link>
          ))}
        </nav>
      )}

      {lista.length === 0 && <div role="alert" className="alert alert-soft">Nenhuma citação deste parlamentar sobre esse tema.</div>}
      {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
        <Card key={c.id} c={c} temas={temas} />
      ))}
      <Paginacao pagina={pagina} paginas={paginas} url={(n) => link({ tema, pagina: n })} />
    </div>
  );
}
