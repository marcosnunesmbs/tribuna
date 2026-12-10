import type { Metadata } from 'next';
import Link from 'next/link';
import { carregar, nomeCasa } from '@/lib/dados';
import { CAMPOS, Filtros, filtrar } from '@/lib/filtros';
import { nomeDoEstado } from '@/lib/ufs';
import { Card } from './Card';
import { Avatar } from './componentes/Avatar';
import { montarStories } from './componentes/stories/montar';
import { Novidades } from './componentes/stories/Novidades';

export const dynamic = 'force-dynamic';
const POR_PAGINA = 20;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Só a primeira página sem filtros é indexada; as variações apontam para "/" e deixam seguir os links.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const variacao = CAMPOS.some((k) => typeof sp[k] === 'string' && sp[k]) || Number(sp.pagina) > 1;
  return { alternates: { canonical: '/' }, ...(variacao && { robots: { index: false, follow: true } }) };
}

export default async function Feed({ searchParams }: Props) {
  const sp = await searchParams;
  const valor = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : undefined);
  const f: Filtros = Object.fromEntries(CAMPOS.map((k) => [k, valor(k)]).filter(([, v]) => v));
  const { citacoes, temas } = await carregar();
  const lista = filtrar(citacoes, f);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Math.floor(Number(valor('pagina'))) || 1));
  const url = (p: number) => `/?${new URLSearchParams({ ...(f as Record<string, string>), pagina: String(p) })}`;

  const parlamentares = [...new Map(citacoes.map((c) => [c.parlamentarId, c.parlamentar]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  // Filtrando por um parlamentar: cabeçalho com a foto oficial.
  const escolhido = f.parlamentar ? citacoes.find((c) => c.parlamentarId === f.parlamentar) : undefined;
  const partidos = [...new Set(citacoes.map((c) => c.partido))].sort();
  const ufs = [...new Set(citacoes.map((c) => c.uf))].sort();

  const select = (nome: keyof Filtros, rotulo: string, opcoes: [string, string][]) => (
    <label className="fieldset py-0">
      <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">{rotulo}</span>
      <select name={nome} defaultValue={f[nome] ?? ''} className="select select-sm w-full">
        <option value="">Todos</option>
        {opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
  const filtrando = Object.keys(f).length > 0;
  // Filtros além da busca: os campos ficam recolhidos e abrem sozinhos quando algum está em uso.
  const outros = Object.keys(f).filter((k) => k !== 'q').length;

  return (
    <div className="flex flex-col gap-4">
      {/* Novidades deste navegador; sem filtro e só na primeira página, para não competir com a busca. */}
      {!filtrando && pagina === 1 && <Novidades stories={montarStories(citacoes, temas)} />}
      <form action="/" className="card border border-base-300 bg-base-100" key={JSON.stringify(f)}>
        <div className="group card-body gap-3 p-3">
          <div className="flex items-center gap-2">
            <label className="input input-sm min-w-0 flex-1">
              <svg viewBox="0 0 24 24" className="size-4 opacity-60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
              <input type="search" name="q" defaultValue={f.q ?? ''} placeholder="Buscar palavra ou nome" aria-label="Buscar" />
            </label>
            {/* Sem JavaScript: a caixa (sem name, não vai no endereço) mostra ou esconde os demais campos. */}
            <label className="btn btn-ghost btn-sm gap-1 has-[:checked]:btn-active has-[:focus-visible]:outline-2">
              <input type="checkbox" id="mais-filtros" className="sr-only" defaultChecked={outros > 0} aria-controls="campos-filtro" />
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
              <span className="hidden sm:inline">Filtros</span>
              {outros > 0 && <span className="badge badge-primary badge-xs">{outros}</span>}
            </label>
            <button type="submit" className="btn btn-primary btn-sm">Buscar</button>
            {filtrando && <Link href="/" className="btn btn-ghost btn-sm px-2">Limpar</Link>}
          </div>
          <div id="campos-filtro" className="hidden grid-cols-2 gap-x-3 gap-y-1 group-has-[#mais-filtros:checked]:grid sm:grid-cols-4">
            {select('parlamentar', 'Parlamentar', parlamentares)}
            {select('tema', 'Tema', temas.filter((t) => t.ativo).map((t) => [t.slug, t.nome]))}
            {select('casa', 'Casa', (['camara', 'senado'] as const).map((c) => [c, nomeCasa(c)]))}
            {select('partido', 'Partido', partidos.map((p) => [p, p]))}
            {select('uf', 'UF', ufs.map((u) => [u, `${u} · ${nomeDoEstado(u)}`]))}
            <label className="fieldset py-0">
              <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">De</span>
              <input type="date" name="de" defaultValue={f.de ?? ''} className="input input-sm w-full" />
            </label>
            <label className="fieldset py-0">
              <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">Até</span>
              <input type="date" name="ate" defaultValue={f.ate ?? ''} className="input input-sm w-full" />
            </label>
          </div>
        </div>
      </form>

      {escolhido && (
        <div className="flex items-center gap-4 rounded-box border border-base-300 bg-base-100 p-4">
          <Avatar casa={escolhido.casa} id={escolhido.parlamentarId} nome={escolhido.parlamentar} tamanho={64} />
          <div>
            <h2 className="font-serif text-xl font-bold">{escolhido.parlamentar}</h2>
            <p className="text-sm text-base-content/70">
              {escolhido.partido}-{escolhido.uf} · {escolhido.casa === 'camara' ? 'Deputado(a) federal' : 'Senador(a)'}
            </p>
          </div>
        </div>
      )}
      {citacoes.length === 0 ? (
        <div role="alert" className="alert alert-soft">Nenhuma citação publicada ainda.</div>
      ) : (
        <p className="text-sm text-base-content/70">
          {lista.length} {lista.length === 1 ? 'citação' : 'citações'}
          {filtrando && ' com estes filtros'}
        </p>
      )}
      {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
        <Card key={c.id} c={c} temas={temas} />
      ))}
      {paginas > 1 && (
        <nav className="join self-center" aria-label="Páginas">
          {pagina > 1 ? <Link href={url(pagina - 1)} className="join-item btn btn-sm">← Mais recentes</Link>
            : <span className="join-item btn btn-sm btn-disabled">← Mais recentes</span>}
          <span className="join-item btn btn-sm pointer-events-none">{pagina} de {paginas}</span>
          {pagina < paginas ? <Link href={url(pagina + 1)} className="join-item btn btn-sm">Mais antigas →</Link>
            : <span className="join-item btn btn-sm btn-disabled">Mais antigas →</span>}
        </nav>
      )}
    </div>
  );
}
