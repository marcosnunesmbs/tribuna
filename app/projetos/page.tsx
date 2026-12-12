import type { Metadata } from 'next';
import Link from 'next/link';
import { type ProjetoNaLista, carregarProjetosPublicos, carregarTemas, nomeCasa } from '@/lib/dados';
import { CartaoProjeto } from '../componentes/votacoes/CartaoProjeto';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
type Aba = 'em-votacao' | 'votados' | 'todos';

const ABAS: [Aba, string][] = [['em-votacao', 'Em votação'], ['votados', 'Votados'], ['todos', 'Todos']];
const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
const DIAS_EM_VOTACAO = 7;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const filtrando = Boolean(texto(sp.aba) || texto(sp.casa) || texto(sp.tipo) || texto(sp.tema));
  return {
    title: 'Projetos em votação',
    description: 'Projetos de lei e PECs votados no Plenário da Câmara e do Senado: resultado, placar e o voto de cada parlamentar.',
    alternates: { canonical: '/projetos' },
    ...(filtrando && { robots: { index: false, follow: true } }),
  };
}

// Dia de calendário de Brasília, N dias atrás (AAAA-MM-DD).
const diaBrasilia = (atras = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() - atras * 86_400_000));

/** "Em votação": na pauta hoje ou com votação principal nos últimos 7 dias. */
const emVotacao = (p: ProjetoNaLista, desde: string) => p.naPautaHoje || Boolean(p.ultima && p.ultima.dataHora.slice(0, 10) >= desde);

export default async function Projetos({ searchParams }: Props) {
  const sp = await searchParams;
  const [todos, temas] = await Promise.all([carregarProjetosPublicos(), carregarTemas()]);
  const aba = ABAS.find(([k]) => k === texto(sp.aba))?.[0] ?? 'em-votacao';
  const casa = (['camara', 'senado'] as const).find((c) => c === texto(sp.casa));
  const tipos = [...new Set(todos.map((p) => p.sigla))].sort();
  const tipo = tipos.find((t) => t === texto(sp.tipo).toUpperCase());
  const temasUsados = temas.filter((t) => todos.some((p) => p.temas.includes(t.slug)));
  const tema = temasUsados.find((t) => t.slug === texto(sp.tema))?.slug;
  const desde = diaBrasilia(DIAS_EM_VOTACAO);

  const daAba = (a: Aba) => todos.filter((p) => a === 'todos' || (a === 'votados' ? Boolean(p.ultima) : emVotacao(p, desde)));
  const lista = daAba(aba).filter((p) =>
    (!casa || (p.ultima?.casa ?? p.casaOrigem) === casa) && (!tipo || p.sigla === tipo) && (!tema || p.temas.includes(tema)))
    // Na pauta hoje vem primeiro em "Em votação".
    .sort((a, b) => (aba === 'em-votacao' ? Number(b.naPautaHoje) - Number(a.naPautaHoje) : 0));
  const filtrando = Boolean(casa || tipo || tema);
  const endereco = (a: Aba) => {
    const q = new URLSearchParams();
    if (a !== 'em-votacao') q.set('aba', a);
    if (casa) q.set('casa', casa);
    if (tipo) q.set('tipo', tipo);
    if (tema) q.set('tema', tema);
    return `/projetos${q.size ? `?${q}` : ''}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-serif text-2xl font-bold">Projetos</h1>
        <p className="text-sm text-base-content/70">Votações do Plenário da Câmara e do Senado, com o voto de cada parlamentar.</p>
      </div>

      <nav aria-label="Projetos" role="tablist" className="tabs tabs-border">
        {ABAS.map(([k, rotulo]) => (
          <Link key={k} href={endereco(k)} role="tab" aria-selected={aba === k} aria-current={aba === k ? 'page' : undefined}
            className={`tab ${aba === k ? 'tab-active' : ''}`}>
            {rotulo} <span className="ml-1 text-xs text-base-content/60">{daAba(k).length}</span>
          </Link>
        ))}
      </nav>

      {/* Formulário GET: funciona sem JavaScript e o resultado fica no endereço. */}
      <form action="/projetos" className="flex flex-wrap items-end gap-2" key={`${aba}-${casa}-${tipo}-${tema}`}>
        {aba !== 'em-votacao' && <input type="hidden" name="aba" value={aba} />}
        <label className="fieldset py-0">
          <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">Casa</span>
          <select name="casa" defaultValue={casa ?? ''} className="select select-sm w-36">
            <option value="">Todas</option>
            <option value="camara">{nomeCasa('camara')}</option>
            <option value="senado">{nomeCasa('senado')}</option>
          </select>
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">Tipo</span>
          <select name="tipo" defaultValue={tipo ?? ''} className="select select-sm w-28">
            <option value="">Todos</option>
            {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        {temasUsados.length > 0 && (
          <label className="fieldset py-0">
            <span className="fieldset-legend pb-1 pt-0 text-xs font-normal text-base-content/70">Tema</span>
            <select name="tema" defaultValue={tema ?? ''} className="select select-sm w-44">
              <option value="">Todos</option>
              {temasUsados.map((t) => <option key={t.slug} value={t.slug}>{t.nome}</option>)}
            </select>
          </label>
        )}
        <button type="submit" className="btn btn-primary btn-sm">Filtrar</button>
        {filtrando && <Link href={aba === 'em-votacao' ? '/projetos' : `/projetos?aba=${aba}`} className="btn btn-ghost btn-sm">Limpar</Link>}
      </form>

      {lista.length === 0 ? (
        <div role="status" className="alert alert-soft">
          {todos.length === 0 ? 'Nenhum projeto acompanhado ainda.'
            : filtrando ? 'Nenhum projeto com esses filtros.'
            : aba === 'em-votacao' ? `Nenhum projeto na pauta de hoje nem votado nos últimos ${DIAS_EM_VOTACAO} dias.`
            : 'Nenhum projeto aqui ainda.'}
        </div>
      ) : (
        <div className="-mx-4 border-t border-base-300">
          {lista.map((p) => <CartaoProjeto key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
