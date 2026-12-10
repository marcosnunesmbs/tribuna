import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { nomeCasa } from '@/lib/dados';
import { OG_BASE, URL_SITE, urlParlamentar } from '@/lib/site';
import { peloEstado } from '@/lib/ufs';
import { Card } from '../Card';
import { Avatar } from '../componentes/Avatar';
import { ContarAbertura } from '../componentes/ContarAbertura';
import { JsonLd } from '../componentes/JsonLd';
import { LogoPartido } from '../componentes/LogoPartido';
import { Paginacao, paginaPedida } from '../componentes/Paginacao';
import { type TipoGrupo, carregarGrupo, contagemGrupo } from './carregar';

const POR_PAGINA = 20;
type Busca = Record<string, string | string[] | undefined>;

export async function metadadosDoGrupo(tipo: TipoGrupo, segmento: string): Promise<Metadata> {
  const g = await carregarGrupo(tipo, segmento);
  const title = tipo === 'partido' ? `${g.valor}: o que dizem os parlamentares do partido` : `${g.titulo}: o que dizem os parlamentares ${g.de}`;
  const description = `${contagemGrupo(g.citacoes.length, g.parlamentares.length)} ${g.de}, palavra por palavra, com link para a fonte oficial.`;
  return {
    title,
    description,
    alternates: { canonical: g.url },
    openGraph: { ...OG_BASE, type: 'website', url: g.url, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export async function PaginaGrupo({ tipo, segmento, sp }: { tipo: TipoGrupo; segmento: string; sp: Busca }) {
  const g = await carregarGrupo(tipo, segmento);
  const casa = sp.casa === 'camara' || sp.casa === 'senado' ? sp.casa : undefined;
  const lista = casa ? g.citacoes.filter((c) => c.casa === casa) : g.citacoes;
  const { pagina, paginas } = paginaPedida(typeof sp.pagina === 'string' ? sp.pagina : undefined, lista.length, POR_PAGINA);
  const link = (o: { casa?: string; pagina?: number }) => {
    const q = new URLSearchParams();
    if (o.casa) q.set('casa', o.casa);
    if (o.pagina && o.pagina > 1) q.set('pagina', String(o.pagina));
    return q.size ? `${g.url}?${q}` : g.url;
  };
  // Endereço fora do padrão (/partido/PT, /uf/DF): redireciona para o oficial, mantendo o filtro.
  if (`/${tipo === 'partido' ? 'partido' : 'uf'}/${decodeURIComponent(segmento)}` !== g.url) permanentRedirect(link({ casa, pagina }));
  const porCasa = (c: 'camara' | 'senado') => g.citacoes.filter((x) => x.casa === c).length;

  return (
    <div className="flex flex-col gap-4">
      <JsonLd dados={{
        '@type': 'CollectionPage', name: g.titulo, url: `${URL_SITE}${g.url}`, inLanguage: 'pt-BR',
        about: tipo === 'partido' ? { '@type': 'PoliticalParty', name: g.valor } : { '@type': 'State', name: g.titulo },
        mainEntity: { '@type': 'ItemList', numberOfItems: g.citacoes.length },
      }} />
      <ContarAbertura pagina={tipo} alvo={g.valor} />
      <header className="-mx-4 -mt-4 border-b border-base-300">
        <div className="flex flex-col gap-3 px-4 py-4">
          <div className="flex items-center gap-4">
            {tipo === 'partido' && <LogoPartido sigla={g.valor} tamanho={72} />}
            <div className="min-w-0">
              <p className="text-sm text-base-content/60">{g.rotulo}</p>
              <h1 className="flex flex-wrap items-baseline gap-3 font-serif text-3xl font-bold leading-tight">
                {g.titulo}
                {tipo === 'uf' && <span className="badge badge-outline font-sans">{g.valor}</span>}
              </h1>
            </div>
          </div>
          <p className="text-sm text-base-content/70">
            <strong className="text-base-content">{contagemGrupo(g.citacoes.length, g.parlamentares.length)}</strong>{' '}
            {tipo === 'partido' ? `ditas quando estavam no ${g.valor}` : `eleitos ${peloEstado(g.valor)}`}
            {', palavra por palavra, com link para a fonte oficial.'}
          </p>
          <ul className="flex flex-wrap gap-2">
            {g.parlamentares.map((p) => (
              <li key={`${p.casa}:${p.id}`}>
                <Link href={urlParlamentar(p.casa, p.id, p.nome)} className="flex items-center gap-2 rounded-full border border-base-300 py-1 pl-1 pr-3 text-sm hover:bg-base-200">
                  <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={28} />
                  <span className="font-semibold">{p.nome}</span>
                  <span className="text-base-content/60">{tipo === 'partido' ? p.uf : p.partido} · {p.citacoes}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-xs text-base-content/50">
            Cada citação conta para o {tipo === 'partido' ? 'partido' : 'estado'} do parlamentar na época da fala, segundo a Câmara e o Senado.
          </p>
        </div>
      </header>

      <nav aria-label="Casa" className="flex flex-wrap items-center gap-2">
        <Link href={link({})} className={`badge ${!casa ? 'badge-neutral' : 'badge-outline'}`}>Todas ({g.citacoes.length})</Link>
        {(['camara', 'senado'] as const).filter((c) => porCasa(c) > 0).map((c) => (
          <Link key={c} href={link({ casa: c })} aria-current={casa === c ? 'page' : undefined}
            className={`badge ${casa === c ? (c === 'camara' ? 'badge-primary' : 'badge-secondary') : 'badge-outline'}`}>
            {nomeCasa(c)} ({porCasa(c)})
          </Link>
        ))}
      </nav>

      {lista.length === 0 && <div role="alert" className="alert alert-soft">Nenhuma citação desta Casa.</div>}
      <div className="-mx-4 border-t border-base-300">
        {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
        <Card key={c.id} c={c} temas={g.temas} />
      ))}
      </div>
      <Paginacao pagina={pagina} paginas={paginas} url={(n) => link({ casa, pagina: n })} />
    </div>
  );
}
