import type { Metadata } from 'next';
import Link from 'next/link';
import { carregar, carregarParlamentares, nomeCasa } from '@/lib/dados';
import { contarPorParlamentar } from '@/lib/indices.mjs';
import { urlParlamentar } from '@/lib/site';
import { nomeDoEstado } from '@/lib/ufs';
import { Avatar } from '../componentes/Avatar';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
type Casa = 'camara' | 'senado';

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
const casaValida = (v: string | undefined): Casa | undefined => (v === 'camara' || v === 'senado' ? v : undefined);

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const filtrando = Boolean(texto(sp.casa) || texto(sp.uf) || texto(sp.partido));
  return {
    title: 'Parlamentares',
    description: 'Deputados e senadores com falas publicadas no Tribuna, com partido, estado e Casa.',
    alternates: { canonical: '/parlamentares' },
    ...(filtrando && { robots: { index: false, follow: true } }),
  };
}

export default async function Parlamentares({ searchParams }: Props) {
  const sp = await searchParams;
  const [{ citacoes }, cadastro] = await Promise.all([carregar(), carregarParlamentares()]);
  const contagem = contarPorParlamentar(citacoes);
  // Só quem tem citação publicada (como as páginas de perfil); partido e UF do cadastro atual.
  const todos = cadastro
    .map((p) => ({ ...p, n: contagem.get(`${p.casa}:${p.id}`) ?? 0 }))
    .filter((p) => p.n > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const ufs = [...new Set(todos.map((p) => p.uf))].sort();
  const partidos = [...new Set(todos.map((p) => p.partido).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const casa = casaValida(texto(sp.casa));
  const uf = ufs.find((u) => u === texto(sp.uf)?.toUpperCase());
  const partido = partidos.find((x) => x.toUpperCase() === texto(sp.partido)?.toUpperCase());
  const lista = todos.filter((p) => (!casa || p.casa === casa) && (!uf || p.uf === uf) && (!partido || p.partido === partido));
  const filtrando = Boolean(casa || uf || partido);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-2xl font-bold">Parlamentares</h1>
      {/* Formulário GET: funciona sem JavaScript e o resultado fica no endereço. */}
      <form action="/parlamentares" className="flex flex-wrap items-end gap-2" key={`${casa}-${uf}-${partido}`}>
        <label className="fieldset py-0">
          <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">Casa</span>
          <select name="casa" defaultValue={casa ?? ''} className="select select-sm w-36">
            <option value="">Todas</option>
            <option value="camara">{nomeCasa('camara')}</option>
            <option value="senado">{nomeCasa('senado')}</option>
          </select>
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">Partido</span>
          <select name="partido" defaultValue={partido ?? ''} className="select select-sm w-36">
            <option value="">Todos</option>
            {partidos.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">UF</span>
          <select name="uf" defaultValue={uf ?? ''} className="select select-sm w-48">
            <option value="">Todas</option>
            {ufs.map((u) => <option key={u} value={u}>{u} · {nomeDoEstado(u)}</option>)}
          </select>
        </label>
        <button type="submit" className="btn btn-primary btn-sm">Filtrar</button>
        {filtrando && <Link href="/parlamentares" className="btn btn-ghost btn-sm">Limpar</Link>}
      </form>

      {todos.length === 0 ? (
        <div role="alert" className="alert alert-soft">Nenhuma citação publicada ainda.</div>
      ) : lista.length === 0 ? (
        <div role="status" className="alert alert-soft flex flex-wrap justify-between">
          <span>Não há parlamentares com esses filtros.</span>
          <Link href="/parlamentares" className="btn btn-sm">Limpar filtros</Link>
        </div>
      ) : (
        <p className="text-sm text-base-content/70">
          {lista.length} {lista.length === 1 ? 'parlamentar' : 'parlamentares'} com citação publicada
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {lista.map((p) => (
          <li key={`${p.casa}:${p.id}`}>
            <Link href={urlParlamentar(p.casa, p.id, p.nome)}
              className="card card-side items-center gap-3 border border-base-300 bg-base-100 p-3 transition-colors hover:border-primary">
              <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={56} />
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{p.nome}</h2>
                <p className="text-sm text-base-content/70">
                  {p.partido}-{p.uf} · {nomeCasa(p.casa)}
                </p>
                <p className="text-sm text-base-content/70">
                  {p.n} {p.n === 1 ? 'citação' : 'citações'}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
