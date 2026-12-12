import type { Metadata } from 'next';
import Link from 'next/link';
import { carregarTemas, nomeCasa, projetosDoTema } from '@/lib/dados';
import { OG_BASE, urlTema } from '@/lib/site';
import { Card } from '../../Card';
import { JsonLd, paginaDoTema } from '../../componentes/JsonLd';
import { ContarAbertura } from '../../componentes/ContarAbertura';
import { CartaoProjeto } from '../../componentes/votacoes/CartaoProjeto';
import { Paginacao, paginaPedida } from '../../componentes/Paginacao';
import { carregarTema, contagem, rotuloTipo } from './carregar';

export const dynamic = 'force-dynamic';
const POR_PAGINA = 20;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { tema: t, citacoes, parlamentares } = await carregarTema(slug);
  const url = urlTema(t.slug);
  const title = `${t.nome}: o que dizem deputados e senadores`;
  const description = `${contagem(citacoes.length, parlamentares)} sobre ${t.nome}, palavra por palavra, com link para a fonte oficial.` +
    (t.descricao ? ` ${t.descricao}` : '');
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...OG_BASE, type: 'website', url, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PaginaTema({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { tema: t, citacoes, parlamentares } = await carregarTema(slug);
  const casa = sp.casa === 'camara' || sp.casa === 'senado' ? sp.casa : undefined;
  const [temas, projetos] = await Promise.all([carregarTemas(), projetosDoTema(slug)]);
  const lista = casa ? citacoes.filter((c) => c.casa === casa) : citacoes;
  const { pagina, paginas } = paginaPedida(typeof sp.pagina === 'string' ? sp.pagina : undefined, lista.length, POR_PAGINA);
  const url = urlTema(t.slug);
  const link = (o: { casa?: string; pagina?: number }) => {
    const q = new URLSearchParams();
    if (o.casa) q.set('casa', o.casa);
    if (o.pagina && o.pagina > 1) q.set('pagina', String(o.pagina));
    return q.size ? `${url}?${q}` : url;
  };
  const porCasa = (c: 'camara' | 'senado') => citacoes.filter((x) => x.casa === c).length;

  return (
    <div className="flex flex-col gap-4">
      <JsonLd dados={paginaDoTema(t, citacoes.length)} />
      <ContarAbertura pagina="tema" alvo={t.slug} />
      <header className="card border border-base-300 bg-base-100">
        <div className="card-body gap-2">
          <p className="text-sm text-base-content/60">{rotuloTipo(t.tipo)}</p>
          <h1 className="font-serif text-3xl font-bold leading-tight">{t.nome}</h1>
          {t.descricao && <p className="text-base-content/80">{t.descricao}</p>}
          {t.tipo === 'projeto' && t.ementa && (
            <p className="font-serif text-base-content/80"><span className="font-sans font-semibold">Ementa:</span> {t.ementa}</p>
          )}
          {t.tipo === 'projeto' && t.link && (
            <a href={t.link} target="_blank" rel="noreferrer" className="link link-primary self-start text-sm">Página oficial do projeto ↗</a>
          )}
          <p className="text-sm text-base-content/70">
            <strong className="text-base-content">{contagem(citacoes.length, parlamentares)}</strong>, palavra por palavra, com link para a fonte oficial.
          </p>
        </div>
      </header>

      {projetos.length > 0 && pagina === 1 && (
        <section aria-labelledby="projetos-do-tema" className="flex flex-col gap-2">
          <h2 id="projetos-do-tema" className="flex items-baseline justify-between gap-2 text-lg font-bold">
            Projetos sobre o tema
            {projetos.length > 3 && (
              <Link href={`/projetos?aba=todos&tema=${t.slug}`} className="link link-primary text-sm font-normal">Ver os {projetos.length}</Link>
            )}
          </h2>
          <div className="-mx-4 border-t border-base-300">
            {projetos.slice(0, 3).map((p) => <CartaoProjeto key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {citacoes.length > 0 && <nav aria-label="Casa" className="flex flex-wrap items-center gap-2">
        <Link href={link({})} className={`badge ${!casa ? 'badge-neutral' : 'badge-outline'}`}>Todas ({citacoes.length})</Link>
        {(['camara', 'senado'] as const).filter((c) => porCasa(c) > 0).map((c) => (
          <Link key={c} href={link({ casa: c })} aria-current={casa === c ? 'page' : undefined}
            className={`badge ${casa === c ? (c === 'camara' ? 'badge-primary' : 'badge-secondary') : 'badge-outline'}`}>
            {nomeCasa(c)} ({porCasa(c)})
          </Link>
        ))}
      </nav>}

      {lista.length === 0 && (
        <div role="alert" className="alert alert-soft">
          {citacoes.length ? 'Nenhuma citação desta Casa sobre o tema.' : 'Ainda não há citação publicada sobre o tema.'}
        </div>
      )}
      <div className="-mx-4 border-t border-base-300">
        {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
        <Card key={c.id} c={c} temas={temas} />
      ))}
      </div>
      <Paginacao pagina={pagina} paginas={paginas} url={(n) => link({ casa, pagina: n })} />
    </div>
  );
}
