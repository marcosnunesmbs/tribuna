import type { Metadata } from 'next';
import Link from 'next/link';
import { type Casa, type VotacaoPublica, carregar, carregarTemas, formatarData, idsCitacoesDoProjeto, nomeCasa } from '@/lib/dados';
import { linksDaPagina } from '@/lib/compartilhar.mjs';
import { OG_BASE, URL_SITE, urlProjeto, urlTema, urlVotacao } from '@/lib/site';
import { mencionaProjeto, slugProjeto } from '@/scripts/votacoes.mjs';
import { Compartilhar } from '../../componentes/Compartilhar';
import { ContarAbertura } from '../../componentes/ContarAbertura';
import { JsonLd, legislacao } from '../../componentes/JsonLd';
import { Card } from '../../Card';
import { BarraPlacar } from '../../componentes/votacoes/BarraPlacar';
import { carregarProjeto, linkCamara, linkSenado, nomeProjeto, quando, resultado, tituloVotacao } from './carregar';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { projeto: p } = await carregarProjeto((await params).slug);
  const url = urlProjeto(p);
  const title = `${nomeProjeto(p)}${p.apelido ? ` · ${p.apelido}` : ''}: votações e quem votou`;
  const description = (p.resumo ?? p.ementa ?? '').slice(0, 200) || `Votações do ${nomeProjeto(p)} na Câmara e no Senado.`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...OG_BASE, type: 'website', url, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

// Ordem dos grupos em "Todas as votações". Destaques e procedimentos ficam recolhidos (RECOLHIDOS).
const GRUPOS = [
  ['principal', 'Texto principal'],
  ['redacao_final', 'Redação final'],
  ['a_classificar', 'Outras votações'],
] as const;

/** Votações que ficam numa expansão fechada: tipo, singular, plural e exemplos. */
const RECOLHIDOS = [
  ['destaque', 'votação de destaque ou emenda', 'votações de destaques e emendas', 'trechos votados em separado, emendas de plenário…'],
  ['procedimento', 'votação de procedimento', 'votações de procedimento', 'requerimentos, urgência, adiamento…'],
] as const;

export default async function PaginaProjeto({ params }: Props) {
  const { slug } = await params;
  const { projeto: p, votacoes } = await carregarProjeto(slug);
  const [{ citacoes }, temas, ligadas] = await Promise.all([carregar(), carregarTemas(), idsCitacoesDoProjeto(p.id)]);

  const principais = votacoes.filter((v) => v.tipo === 'principal');
  const ultimaPor = (c: Casa) => principais.find((v) => v.casa === c);
  const casas = (['camara', 'senado'] as const).filter((c) => votacoes.some((v) => v.casa === c));
  const temasDoProjeto = temas.filter((t) => p.temas.includes(t.slug));
  // Citações ligadas ao projeto (IA, texto ou admin), as que citam o número ou o apelido e as com um tema de tipo
  // "projeto" ligado a ele pelo admin.
  const temasProjeto = new Set(temasDoProjeto.filter((t) => t.tipo === 'projeto').map((t) => t.slug));
  const disseram = citacoes.filter((c) => ligadas.has(c.id) || c.temas.some((t) => temasProjeto.has(t))
    || mencionaProjeto(`${c.trecho}\n${c.contexto ?? ''}`, p)).slice(0, 20);
  const camara = linkCamara(p.idCamara);
  const senado = linkSenado(votacoes);
  const capa = casas.length === 2 ? 'bg-linear-to-r from-primary to-secondary'
    : (casas[0] ?? p.casaOrigem) === 'senado' ? 'bg-secondary' : 'bg-primary';

  // Linha do tempo: apresentação e votações principais, da mais antiga para a mais recente.
  const linha = [
    ...(p.apresentadoEm ? [{ data: p.apresentadoEm, texto: `Apresentado${p.casaOrigem ? ` ${p.casaOrigem === 'camara' ? 'na Câmara' : 'no Senado'}` : ''}`, v: null }] : []),
    ...[...principais].reverse().map((v) => ({ data: v.dataHora.slice(0, 10), texto: tituloVotacao(p.sigla, v), v })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <ContarAbertura pagina="projeto" alvo={slugProjeto(p)} />
      <JsonLd dados={legislacao(p, [camara, senado, p.urlTeor])} />
      <header className="-mx-4 -mt-4 border-b border-base-300">
        <div className={`h-20 sm:h-24 ${capa}`} aria-hidden="true">
          <div className="h-full w-full bg-linear-to-br from-transparent to-black/25" />
        </div>
        <div className="flex flex-col gap-2 px-4 py-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {casas.map((c) => (
              <span key={c} className={`badge badge-sm ${c === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(c)}</span>
            ))}
            {p.naPautaHoje && <span className="badge badge-info badge-soft badge-sm">na pauta hoje</span>}
            <Compartilhar id={slugProjeto(p)} pagina="projeto" titulo={nomeProjeto(p)} imagem={`${urlProjeto(p)}/opengraph-image`}
              links={linksDaPagina({
                caminho: urlProjeto(p),
                texto: `${nomeProjeto(p)}${p.apelido ? ` (${p.apelido})` : ''}: como votaram deputados e senadores e o que disseram`,
                curto: `${nomeProjeto(p)}: como votaram deputados e senadores`,
              }, URL_SITE)} />
          </div>
          <h1 className="font-serif text-3xl font-bold leading-tight">
            {nomeProjeto(p)}
            {p.apelido && <span className="block text-xl font-semibold text-base-content/80">{p.apelido}</span>}
          </h1>
          {(p.situacaoCamara || p.situacaoSenado) && (
            <dl className="flex flex-col gap-0.5 text-sm">
              {p.situacaoCamara && <div><dt className="inline font-semibold">Câmara: </dt><dd className="inline">{p.situacaoCamara}</dd></div>}
              {p.situacaoSenado && <div><dt className="inline font-semibold">Senado: </dt><dd className="inline">{p.situacaoSenado}</dd></div>}
            </dl>
          )}
          {temasDoProjeto.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {temasDoProjeto.map((t) => <Link key={t.slug} href={urlTema(t.slug)} className="badge badge-outline badge-sm">{t.nome}</Link>)}
            </div>
          )}
        </div>
      </header>

      {p.resumo && (
        <section aria-labelledby="resumo" className="rounded-box border border-base-300 bg-base-200/50 p-4">
          <h2 id="resumo" className="text-xs font-semibold uppercase tracking-wide text-base-content/60">Resumo do Tribuna</h2>
          <p className="mt-1 whitespace-pre-line">{p.resumo}</p>
        </section>
      )}
      {p.ementa && (
        <section aria-labelledby="ementa">
          <h2 id="ementa" className="text-xs font-semibold uppercase tracking-wide text-base-content/60">Ementa oficial</h2>
          <p className="mt-1 font-serif text-base-content/90">{p.ementa}</p>
          {p.autoria && <p className="mt-1 text-sm text-base-content/70">Autoria: {p.autoria}</p>}
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {p.urlTeor && <a href={p.urlTeor} target="_blank" rel="noreferrer" className="link link-primary">Inteiro teor ↗</a>}
            {camara && <a href={camara} target="_blank" rel="noreferrer" className="link link-primary">Na Câmara ↗</a>}
            {senado && <a href={senado} target="_blank" rel="noreferrer" className="link link-primary">No Senado ↗</a>}
          </p>
        </section>
      )}

      {casas.some((c) => ultimaPor(c)) && (
        <section aria-labelledby="resultado" className="flex flex-col gap-3">
          <h2 id="resultado" className="font-serif text-xl font-bold">Resultado</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {casas.map((c) => {
              const v = ultimaPor(c);
              return v ? <Resultado key={c} sigla={p.sigla} v={v} url={urlVotacao(p, v.casa, v.idOficial)} /> : null;
            })}
          </div>
        </section>
      )}

      {linha.length > 0 && (
        <section aria-labelledby="linha" className="flex flex-col gap-2">
          <h2 id="linha" className="font-serif text-xl font-bold">Linha do tempo</h2>
          <ol className="timeline timeline-vertical timeline-compact -ml-2">
            {linha.map((e, i) => (
              <li key={i}>
                {i > 0 && <hr className="bg-base-300" />}
                <div className="timeline-middle">
                  <span className={`block size-3 rounded-full ${e.v ? (e.v.casa === 'camara' ? 'bg-primary' : 'bg-secondary') : 'bg-base-300'}`} />
                </div>
                <div className="timeline-end mb-3 text-sm">
                  <time className="text-base-content/60">{formatarData(e.data)}</time>
                  <p>
                    {e.v?.comVotos ? <Link href={urlVotacao(p, e.v.casa, e.v.idOficial)} className="link">{e.texto}</Link> : e.texto}
                    {e.v?.nominal && <span className="text-base-content/60 tabular-nums"> · {e.v.sim} a {e.v.nao}</span>}
                  </p>
                </div>
                {i < linha.length - 1 && <hr className="bg-base-300" />}
              </li>
            ))}
          </ol>
        </section>
      )}

      {votacoes.length > 0 && (
        <section aria-labelledby="todas" className="flex flex-col gap-3">
          <h2 id="todas" className="font-serif text-xl font-bold">Todas as votações ({votacoes.length})</h2>
          {casas.map((c) => {
            const daCasa = votacoes.filter((v) => v.casa === c);
            return (
              <div key={c} className="flex flex-col gap-2">
                <h3 className="font-semibold">{nomeCasa(c)}</h3>
                {GRUPOS.map(([tipo, rotulo]) => {
                  const lista = daCasa.filter((v) => v.tipo === tipo);
                  return lista.length ? (
                    <div key={tipo}>
                      <p className="text-xs font-semibold uppercase tracking-wide text-base-content/60">{rotulo}</p>
                      <ul className="-mx-4 border-t border-base-300">{lista.map((v) => <ItemVotacao key={v.id} v={v} sigla={p.sigla} url={urlVotacao(p, v.casa, v.idOficial)} />)}</ul>
                    </div>
                  ) : null;
                })}
                {RECOLHIDOS.map(([tipo, um, varios, exemplo]) => {
                  const lista = daCasa.filter((v) => v.tipo === tipo);
                  return lista.length ? (
                    <details key={tipo} className="group">
                      <summary className="cursor-pointer text-sm text-base-content/70">
                        {lista.length} {lista.length === 1 ? um : varios} ({exemplo})
                      </summary>
                      <ul className="-mx-4 mt-2 border-t border-base-300">{lista.map((v) => <ItemVotacao key={v.id} v={v} sigla={p.sigla} url={urlVotacao(p, v.casa, v.idOficial)} />)}</ul>
                    </details>
                  ) : null;
                })}
              </div>
            );
          })}
        </section>
      )}

      <section aria-labelledby="disseram" className="flex flex-col gap-2">
        <h2 id="disseram" className="font-serif text-xl font-bold">O que disseram</h2>
        {disseram.length === 0
          ? <p className="text-sm text-base-content/70">Nenhuma citação publicada sobre este projeto ainda.</p>
          : <div className="-mx-4 border-t border-base-300">{disseram.map((c) => <Card key={c.id} c={c} temas={temas} />)}</div>}
      </section>
    </div>
  );
}

function Resultado({ sigla, v, url }: { sigla: string; v: VotacaoPublica; url: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-box border border-base-300 p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`badge badge-sm ${v.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(v.casa)}</span>
        <span className="text-base-content/70">{quando(v)}{v.turno ? ` · ${v.turno}º turno` : ''}</span>
      </div>
      <p className={`text-lg font-bold ${v.aprovada ? 'text-success' : v.aprovada === false ? 'text-error' : ''}`}>{resultado(sigla, v)}</p>
      {v.nominal ? (
        <>
          <BarraPlacar p={v} quorum={v.quorum} rotulo={`Placar no ${nomeCasa(v.casa)}`} />
          {v.comVotos && <Link href={url} className="link link-primary text-sm">Ver quem votou →</Link>}
        </>
      ) : (
        <p className="text-sm text-base-content/70">Votação simbólica, sem registro individual.</p>
      )}
    </div>
  );
}

function ItemVotacao({ v, sigla, url }: { v: VotacaoPublica; sigla: string; url: string }) {
  return (
    <li className="flex flex-col gap-1 border-b border-base-300 px-4 py-3 text-sm">
      <p className="flex flex-wrap items-center gap-x-2 text-base-content/70">
        <span>{quando(v)}</span>
        <span className={v.aprovada ? 'font-semibold text-success' : v.aprovada === false ? 'font-semibold text-error' : ''}>
          {v.aprovada == null ? '' : v.tipo === 'principal' ? `· ${resultado(sigla, v)}` : v.aprovada ? '· aprovada' : '· rejeitada'}
        </span>
        {v.nominal ? <span className="tabular-nums">· Sim {v.sim} · Não {v.nao}</span> : <span>· simbólica</span>}
      </p>
      <p>{v.descricao}</p>
      {v.comVotos ? <Link href={url} className="link link-primary self-start">Ver quem votou</Link>
        : v.nominal && v.linkOficial && (
          <a href={v.linkOficial} target="_blank" rel="noreferrer" className="link link-hover self-start text-base-content/70">
            Votos no site {v.casa === 'camara' ? 'da Câmara' : 'do Senado'} ↗
          </a>
        )}
    </li>
  );
}
