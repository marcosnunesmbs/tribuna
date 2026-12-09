import Link from 'next/link';
import { carregar, nomeCasa } from '@/lib/dados';
import { CAMPOS, Filtros, filtrar } from '@/lib/filtros';
import { Card } from './Card';

export const dynamic = 'force-dynamic';
const POR_PAGINA = 20;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Feed({ searchParams }: Props) {
  const sp = await searchParams;
  const valor = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : undefined);
  const f: Filtros = Object.fromEntries(CAMPOS.map((k) => [k, valor(k)]).filter(([, v]) => v));
  const { citacoes, temas, exemplo } = await carregar();
  const lista = filtrar(citacoes, f);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Math.floor(Number(valor('pagina'))) || 1));
  const url = (p: number) => `/?${new URLSearchParams({ ...(f as Record<string, string>), pagina: String(p) })}`;

  const parlamentares = [...new Map(citacoes.map((c) => [c.parlamentarId, c.parlamentar]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const partidos = [...new Set(citacoes.map((c) => c.partido))].sort();

  const select = (nome: keyof Filtros, rotulo: string, opcoes: [string, string][]) => (
    <label>
      {rotulo}
      <select name={nome} defaultValue={f[nome] ?? ''}>
        <option value="">Todos</option>
        {opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );

  return (
    <>
      {exemplo && (
        <p className="aviso">Dados de exemplo (fictícios). Rode <code>npm run importar</code> para trazer falas reais.</p>
      )}
      <form action="/" className="filtros" key={JSON.stringify(f)}>
        <label className="larga">
          Buscar
          <input type="search" name="q" defaultValue={f.q ?? ''} placeholder="palavra ou nome" />
        </label>
        {select('parlamentar', 'Parlamentar', parlamentares)}
        {select('tema', 'Tema', temas.filter((t) => t.ativo).map((t) => [t.slug, t.nome]))}
        {select('casa', 'Casa', (['camara', 'senado'] as const).map((c) => [c, nomeCasa(c)]))}
        {select('partido', 'Partido', partidos.map((p) => [p, p]))}
        <label>De<input type="date" name="de" defaultValue={f.de ?? ''} /></label>
        <label>Até<input type="date" name="ate" defaultValue={f.ate ?? ''} /></label>
        <div className="botoes">
          <button type="submit">Filtrar</button>
          <Link href="/">Limpar</Link>
        </div>
      </form>

      <p className="contagem">{lista.length} {lista.length === 1 ? 'citação' : 'citações'}</p>
      {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
        <Card key={c.id} c={c} temas={temas} />
      ))}
      {paginas > 1 && (
        <nav className="paginas">
          {pagina > 1 && <Link href={url(pagina - 1)}>← Mais recentes</Link>}
          <span>{pagina} de {paginas}</span>
          {pagina < paginas && <Link href={url(pagina + 1)}>Mais antigas →</Link>}
        </nav>
      )}
    </>
  );
}
