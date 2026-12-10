import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { carregarTemas, nomeCasa } from '@/lib/dados';
import { OG_BASE, urlOficialParlamentar, urlPartido, urlUf } from '@/lib/site';
import { peloEstado } from '@/lib/ufs';
import { Card } from '../../../Card';
import { Avatar } from '../../../componentes/Avatar';
import { JsonLd, pessoa } from '../../../componentes/JsonLd';
import { LogoPartido } from '../../../componentes/LogoPartido';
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

// AAAA-MM-DD... → DD/MM/AAAA
const dataCurta = (data: string) => data.slice(0, 10).split('-').reverse().join('/');

// Aba do perfil: sublinhada na cor do site quando ativa.
const Aba = ({ href, ativa, children }: { href: string; ativa: boolean; children: React.ReactNode }) => (
  <Link href={href} aria-current={ativa ? 'page' : undefined}
    className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition-colors hover:bg-base-200 ${
      ativa ? 'border-primary text-base-content' : 'border-transparent text-base-content/60'}`}>
    {children}
  </Link>
);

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
      {/* Perfil: capa na cor da Casa, foto sobreposta, números e abas por tema. */}
      <header className="-mx-4 -mt-4">
        <div className={`h-28 sm:h-36 ${p.casa === 'camara' ? 'bg-primary' : 'bg-secondary'}`} aria-hidden="true">
          <div className="h-full w-full bg-linear-to-br from-transparent to-black/25" />
        </div>
        <div className="flex items-end justify-between gap-3 px-4">
          <div className="-mt-12 rounded-full bg-base-100 p-1 sm:-mt-14">
            <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={96} />
          </div>
          <a href={urlOficialParlamentar(p.casa, p.id)} target="_blank" rel="noreferrer"
            className="btn btn-sm mt-3 rounded-full">
            Perfil na {nomeCasa(p.casa)} ↗
          </a>
        </div>
        <div className="flex flex-col gap-2 px-4 pt-3">
          <div>
            <h1 className="font-serif text-3xl font-bold leading-tight">{p.nome}</h1>
            <p className="flex flex-wrap items-center gap-x-1.5 text-base-content/70">
              <span className="inline-flex items-center">
                <Link href={urlPartido(p.partido)} className="link link-hover inline-flex items-center gap-1.5">
                  <LogoPartido sigla={p.partido} tamanho={22} />{p.partido}
                </Link>-<Link href={urlUf(p.uf)} className="link link-hover">{p.uf}</Link>
              </span>
              <span aria-hidden="true">·</span>
              <span className={`badge badge-sm ${p.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(p.casa)}</span>
            </p>
          </div>
          <p>{cargo(p.casa)} {peloEstado(p.uf)}. Falas publicadas palavra por palavra, com link para a fonte oficial.</p>
          <p className="flex flex-wrap gap-x-5 text-sm text-base-content/70">
            <span><strong className="text-base text-base-content">{citacoes.length}</strong>{' '}
              {citacoes.length === 1 ? 'citação' : 'citações'}</span>
            <span><strong className="text-base text-base-content">{porTema.length}</strong>{' '}
              {porTema.length === 1 ? 'tema' : 'temas'}</span>
            {citacoes[0] && <span>última fala em <strong className="text-base-content">{dataCurta(citacoes[0].data)}</strong></span>}
          </p>
        </div>
        {porTema.length > 0 && (
          <nav aria-label="Temas" className="mt-3 flex overflow-x-auto border-b border-base-300 px-2 [scrollbar-width:none]">
            <Aba href={link({})} ativa={!tema}>Todas</Aba>
            {porTema.map(([slug, n]) => (
              <Aba key={slug} href={link({ tema: slug })} ativa={tema === slug}>{nomeTema(slug)} <span className="font-normal opacity-60">{n}</span></Aba>
            ))}
          </nav>
        )}
      </header>

      {lista.length === 0 && <div role="alert" className="alert alert-soft">Nenhuma citação deste parlamentar sobre esse tema.</div>}
      {/* Sem borda em cima: a linha das abas já separa. */}
      <div className="-mx-4 -mt-4">
        {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
          <Card key={c.id} c={c} temas={temas} />
        ))}
      </div>
      <Paginacao pagina={pagina} paginas={paginas} url={(n) => link({ tema, pagina: n })} />
    </div>
  );
}
