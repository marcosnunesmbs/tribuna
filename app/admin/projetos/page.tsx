import Link from 'next/link';
import { exigirAdmin } from '@/lib/admin';
import {
  type FiltroProjetos, type ProjetoAdmin, type ResultadoAdmin, type StatusResultado, carregarProjetosAdmin, carregarResultadosAdmin,
  contarNovidadesProjetos, contarSemConferir, detalharVinculos,
} from '@/lib/dados';
import { lerEstadoVinculo } from '@/lib/vinculos';
import { Atualizar } from '../robo/Atualizar';
import { urlProjeto } from '@/lib/site';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { decidirResultadoAcao, removerVinculoAcao, vincularAcao } from '../acoes';
import { Abas } from '../robo/Abas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Projetos' };

const ABAS = [['resultados', 'Resultados'], ['projetos', 'Projetos'], ['citacoes', 'Citações']] as const;
const STATUS: [StatusResultado, string][] = [['pendente', 'Pendentes'], ['publicada', 'Publicados'], ['descartada', 'Descartados']];
const FILTROS: [FiltroProjetos, string][] = [
  ['acompanhados', 'Acompanhados'], ['descobertos', 'Descobertos'], ['novidades', 'Novidades'], ['revisar', 'Revisar'],
  ['pauta', 'Na pauta hoje'],
];
const CASA = { camara: 'Câmara', senado: 'Senado' } as const;

// "2026-12-10T23:29" -> "10/12/2026 23:29" (Senado: sem hora)
const quando = (iso: string, casa: 'camara' | 'senado') =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}${casa === 'camara' ? ` ${iso.slice(11, 16)}` : ''}`;

type Props = { searchParams: Promise<{ aba?: string; status?: string; filtro?: string; q?: string }> };

export default async function Projetos({ searchParams }: Props) {
  await exigirAdmin();
  const params = await searchParams;
  const aba = params.aba === 'projetos' || params.aba === 'citacoes' ? params.aba : 'resultados';
  const status = STATUS.some(([s]) => s === params.status) ? (params.status as StatusResultado) : 'pendente';
  const filtro = FILTROS.some(([f]) => f === params.filtro) ? (params.filtro as FiltroProjetos) : 'acompanhados';
  const q = (params.q ?? '').slice(0, 80);
  const [resultados, projetos, vinculo, novidades] = await Promise.all([
    aba === 'resultados' ? carregarResultadosAdmin(status) : null,
    aba === 'projetos' ? carregarProjetosAdmin(filtro, q) : null,
    aba === 'citacoes' ? carregarAbaCitacoes() : null,
    aba === 'projetos' ? contarNovidadesProjetos() : 0,
  ]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-2xl font-bold">Projetos</h1>
      <Atualizar ativo={vinculo?.estado?.status === 'rodando'} />
      <Abas abas={ABAS} ativa={aba} base="/admin/projetos" rotulo="Seções de projetos">
        {resultados && (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-base-content/70">
              Resultado de votação principal de projeto acompanhado. Só vai ao feed depois de publicado. O título pode ser
              editado; o placar e o resultado são os oficiais.
            </p>
            <div role="tablist" className="tabs tabs-box tabs-sm w-fit">
              {STATUS.map(([s, rotulo]) => (
                <Link key={s} role="tab" href={`/admin/projetos?aba=resultados&status=${s}`} className={`tab ${s === status ? 'tab-active' : ''}`}>
                  {rotulo} <span className="ml-1 tabular-nums opacity-70">{resultados.contagem[s] ?? 0}</span>
                </Link>
              ))}
            </div>
            {resultados.resultados.length === 0 && <p className="text-sm text-base-content/70">Nada aqui.</p>}
            <div className="-mx-4 border-t border-base-300">
              {resultados.resultados.map((r) => <CartaoResultado key={r.id} r={r} />)}
            </div>
          </section>
        )}

        {projetos && (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-base-content/70">
              Projetos que a coleta encontrou em votações e pautas do Plenário. Só os acompanhados têm página pública.
            </p>
            <form className="flex flex-wrap items-center gap-2" action="/admin/projetos">
              <input type="hidden" name="aba" value="projetos" />
              <input type="hidden" name="filtro" value={filtro} />
              <input name="q" defaultValue={q} placeholder="PL 6155, 26/2026 ou apelido" aria-label="Buscar projeto" className="input input-sm w-64" />
              <button className="btn btn-sm">Buscar</button>
            </form>
            <div className="flex flex-wrap gap-2">
              {FILTROS.map(([f, rotulo]) => (
                <Link key={f} href={`/admin/projetos?aba=projetos&filtro=${f}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
                  className={`btn btn-xs ${f === filtro ? 'btn-primary' : 'btn-ghost'}`} aria-current={f === filtro ? 'page' : undefined}>
                  {rotulo}
                  {f === 'novidades' && novidades > 0 && <span className="badge badge-warning badge-xs tabular-nums">{novidades}</span>}
                </Link>
              ))}
            </div>
            {projetos.length === 0 && <p className="text-sm text-base-content/70">Nenhum projeto.</p>}
            <ul className="-mx-4 border-t border-base-300">
              {projetos.map((p) => (
                <li key={p.id} className="border-b border-base-300">
                  <Link href={`/admin/projetos/${p.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-base-200">
                    <span className="font-semibold tabular-nums">{p.sigla} {p.numero}/{p.ano}</span>
                    {p.apelido && <span className="text-base-content/80">{p.apelido}</span>}
                    {p.acompanhar && <span className="badge badge-primary badge-soft badge-sm">acompanhado</span>}
                    <Novidade n={p.novidade} />
                    {p.naPautaHoje && <span className="badge badge-info badge-soft badge-sm">na pauta hoje</span>}
                    {p.temaSugerido && <span className="badge badge-accent badge-soft badge-sm" title="A IA sugeriu um tema novo para este projeto">tema novo</span>}
                    {!p.classificado && <span className="badge badge-ghost badge-sm" title="A IA ainda não sugeriu temas">não classificado</span>}
                    {p.revisar > 0 && <span className="badge badge-warning badge-soft badge-sm" title="A descrição oficial cita outro projeto que o registrado pela Casa">revisar</span>}
                    <span className="ml-auto text-sm text-base-content/60">
                      {p.votacoes} {p.votacoes === 1 ? 'votação' : 'votações'}
                      {p.ultima && <> · última {p.ultima.slice(8, 10)}/{p.ultima.slice(5, 7)}</>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {vinculo && <AbaCitacoes {...vinculo} />}
      </Abas>
    </div>
  );
}

async function carregarAbaCitacoes() {
  const [estado, semConferir] = await Promise.all([lerEstadoVinculo(), contarSemConferir()]);
  return { estado, semConferir, vinculos: estado ? await detalharVinculos(estado.vinculos) : [] };
}

function AbaCitacoes({ estado, semConferir, vinculos }: Awaited<ReturnType<typeof carregarAbaCitacoes>>) {
  const rodando = estado?.status === 'rodando';
  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-base-content/70">
        A IA (motor e modelo do robô de falas) lê o trecho e o parágrafo das citações publicadas e liga cada uma aos
        projetos acompanhados de que ela trata: pelo número, pelo apelido ou por um ponto específico do projeto, nunca
        só pelo assunto geral. O vínculo aparece na hora no cartão público; confira a lista abaixo e desfaça o que não
        servir. Cada citação conferida não é paga de novo, a não ser que você peça.
      </p>
      <form action={vincularAcao} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-base-content/70">Falas de</span>
          <select name="dias" defaultValue="30" className="select select-sm w-40">
            <option value="30">últimos 30 dias</option>
            <option value="90">últimos 90 dias</option>
            <option value="365">último ano</option>
            <option value="todas">qualquer data</option>
          </select>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name="todas" className="checkbox checkbox-sm" />
          Conferir de novo as já conferidas (ex.: depois de acompanhar um projeto novo)
        </label>
        <BotaoEnviar className="btn btn-primary btn-sm" disabled={rodando}>Vincular citações publicadas</BotaoEnviar>
      </form>
      <p className="text-sm text-base-content/70">{semConferir} citação(ões) publicada(s) ainda não conferida(s).</p>

      {estado && (
        <div className="flex flex-col gap-2 rounded-box border border-base-300 p-4">
          <p className="text-sm">
            <b>{rodando ? 'Rodando…' : estado.status === 'ok' ? 'Última vinculação' : 'Última vinculação (com erro)'}</b>
            {' · '}{estado.inicio.slice(8, 10)}/{estado.inicio.slice(5, 7)} {estado.inicio.slice(11, 16)}
            {!rodando && <> · {estado.conferidas} conferidas · {estado.ligadas} vínculo(s) novo(s){estado.erros ? ` · ${estado.erros} erro(s)` : ''}</>}
          </p>
          {estado.log.length > 0 && (
            <details className="text-xs" open={rodando}>
              <summary className="cursor-pointer text-base-content/70">Registro</summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">{estado.log.join(String.fromCharCode(10))}</pre>
            </details>
          )}
        </div>
      )}

      {vinculos.length > 0 && (
        <ul className="-mx-4 border-t border-base-300">
          {vinculos.map((v) => (
            <li key={`${v.citacao}-${v.projeto}`} className="flex flex-col gap-1 border-b border-base-300 px-4 py-3 text-sm">
              <p className="text-base-content/70">
                {v.parlamentar} · {v.data} →{' '}
                <span className="badge badge-soft badge-neutral badge-sm">{v.apelido || `${v.sigla} ${v.numero}/${v.ano}`}</span>
              </p>
              <p className="font-serif">«{v.trecho}»</p>
              <div className="flex gap-3">
                <Link href={`/citacao/${v.citacao}`} target="_blank" className="link link-primary">Ver citação</Link>
                <form action={removerVinculoAcao}>
                  <input type="hidden" name="citacao" value={v.citacao} />
                  <input type="hidden" name="projeto" value={v.projeto} />
                  <BotaoEnviar className="btn btn-ghost btn-xs text-error">Desfazer</BotaoEnviar>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CartaoResultado({ r }: { r: ResultadoAdmin }) {
  const ref = { sigla: r.sigla, numero: r.numero, ano: r.ano };
  return (
    <form action={decidirResultadoAcao} className="flex flex-col gap-2 border-b border-base-300 px-4 py-4">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="status" value={r.status} />
      <div className="flex flex-wrap items-center gap-x-2 text-sm text-base-content/70">
        <span className={`badge badge-sm ${r.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{CASA[r.casa]}</span>
        <span>{quando(r.dataHora, r.casa)}</span>
        <span>·</span>
        <Link href={`/admin/projetos/${r.projetoId}`} className="link">{r.sigla} {r.numero}/{r.ano}{r.apelido ? ` (${r.apelido})` : ''}</Link>
      </div>
      <label className="fieldset py-0">
        <span className="fieldset-legend">Título</span>
        <input name="titulo" defaultValue={r.titulo} maxLength={300} required className="input w-full font-serif" />
      </label>
      <p className="text-sm">
        <b className={r.aprovada ? 'text-success' : r.aprovada === false ? 'text-error' : ''}>
          {r.aprovada ? 'Aprovado' : r.aprovada === false ? 'Rejeitado' : 'Sem resultado'}
        </b>
        {' · '}<span className="tabular-nums">Sim {r.sim} · Não {r.nao}{r.abstencao ? ` · Abstenção ${r.abstencao}` : ''}</span>
        {r.quorum && <span className="text-base-content/60"> · quórum {r.quorum}</span>}
      </p>
      <p className="text-xs text-base-content/60">{r.descricao}</p>
      <div className="flex flex-wrap justify-end gap-2">
        {r.status === 'publicada' && (
          <Link href={urlProjeto(ref)} className="btn btn-ghost btn-sm" target="_blank">Ver no site</Link>
        )}
        <BotaoEnviar name="acao" value="salvar" className="btn btn-ghost btn-sm">Salvar título</BotaoEnviar>
        {r.status !== 'descartada' && <BotaoEnviar name="acao" value="descartar" className="btn btn-outline btn-sm">Descartar</BotaoEnviar>}
        {r.status === 'publicada'
          ? <BotaoEnviar name="acao" value="retirar" className="btn btn-outline btn-sm">Retirar do feed</BotaoEnviar>
          : <BotaoEnviar name="acao" value="publicar" className="btn btn-primary btn-sm">Publicar</BotaoEnviar>}
      </div>
    </form>
  );
}

/** Etiqueta do que mudou desde a última vez que o admin abriu o projeto. */
function Novidade({ n }: { n: ProjetoAdmin['novidade'] }) {
  const itens = [
    n.votacoes > 0 && `${n.votacoes} ${n.votacoes === 1 ? 'votação nova' : 'votações novas'}`,
    n.situacao && 'situação mudou',
  ].filter(Boolean) as string[];
  if (n.nunca) return <span className="badge badge-warning badge-sm" title="Descoberto pela coleta e ainda não aberto no painel">novo</span>;
  if (!itens.length) return null;
  return <span className="badge badge-warning badge-sm" title="Desde a última vez que você abriu o projeto">{itens.join(' · ')}</span>;
}
