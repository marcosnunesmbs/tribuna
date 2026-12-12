import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { Suspense } from 'react';
import { type VotoDoParlamentar, carregarTemas, nomeCasa, votosDoParlamentar } from '@/lib/dados';
import { linksDaPagina } from '@/lib/compartilhar.mjs';
import { OG_BASE, URL_SITE, urlOficialParlamentar, urlParlamentar, urlPartido, urlUf, urlVotacao } from '@/lib/site';
import { seguiuOrientacao } from '@/scripts/votacoes.mjs';
import { peloEstado } from '@/lib/ufs';
import { Card } from '../../../Card';
import { Avatar } from '../../../componentes/Avatar';
import { JsonLd, pessoa } from '../../../componentes/JsonLd';
import { LogoPartido } from '../../../componentes/LogoPartido';
import { Compartilhar } from '../../../componentes/Compartilhar';
import { ContarAbertura } from '../../../componentes/ContarAbertura';
import { Paginacao, paginaPedida } from '../../../componentes/Paginacao';
import { RolagemLateral } from '../../../componentes/RolagemLateral';
import { MandatoEsqueleto } from '../../../componentes/Esqueletos';
import { COR_VOTO } from '../../../componentes/votacoes/BarraPlacar';
import { nomeProjeto, quando, tituloVotacao } from '../../../projeto/[slug]/carregar';
import { cargo, carregarParlamentar, temasMaisCitados } from './carregar';
import { Mandato } from './Mandato';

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
  const votosAberta = texto(sp.aba) === 'votos';
  const mandatoAberta = texto(sp.aba) === 'mandato';
  // Endereço sem nome ou com nome antigo: manda para o canônico, mantendo filtro e página.
  if (`/parlamentar/${casa}/${decodeURIComponent(id)}` !== url) {
    const resto = new URLSearchParams(Object.entries({ aba: texto(sp.aba), tema, pagina: texto(sp.pagina) }).filter(([, v]) => v) as [string, string][]);
    permanentRedirect(resto.size ? `${url}?${resto}` : url);
  }

  const [temas, votos] = await Promise.all([carregarTemas(), votosDoParlamentar(p.casa, p.id)]);
  const nomeTema = (slug: string) => temas.find((t) => t.slug === slug)?.nome ?? slug;
  const porTema = temasMaisCitados(citacoes);
  const lista = tema ? citacoes.filter((c) => c.temas.includes(tema)) : citacoes;
  const { pagina, paginas } = paginaPedida(texto(sp.pagina), votosAberta ? votos.length : lista.length, POR_PAGINA);
  const link = (o: { votos?: boolean; mandato?: boolean; tema?: string; pagina?: number }) => {
    const q = new URLSearchParams();
    if (o.mandato) q.set('aba', 'mandato');
    else if (o.votos) q.set('aba', 'votos');
    else if (o.tema) q.set('tema', o.tema);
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
          <div className="mt-3 flex items-center gap-1">
            <Compartilhar id={`${p.casa}:${p.id}`} pagina="parlamentar" titulo={p.nome} className=""
              imagem={`${urlParlamentar(p.casa, p.id, p.nome)}/opengraph-image`}
              links={linksDaPagina({
                caminho: urlParlamentar(p.casa, p.id, p.nome),
                texto: `${p.nome} (${p.partido}-${p.uf}): o que disse ${p.casa === 'camara' ? 'na Câmara' : 'no Senado'}, palavra por palavra, e como votou`,
                curto: `${p.nome} (${p.partido}-${p.uf}): falas e votos`,
              }, URL_SITE)} />
            <a href={urlOficialParlamentar(p.casa, p.id)} target="_blank" rel="noreferrer"
              className="btn btn-sm rounded-full">
              Perfil na {nomeCasa(p.casa)} ↗
            </a>
          </div>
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
        {/* "Mandato" e "Votos" ficam fixas à esquerda, separadas das abas de tema, que rolam de lado. */}
        <div className="mt-3 flex border-b border-base-300">
          <nav aria-label="Mandato e votos" className="flex shrink-0 border-r border-base-300 px-2">
            <Aba href={link({ mandato: true })} ativa={mandatoAberta}>Mandato</Aba>
            <Aba href={link({ votos: true })} ativa={votosAberta}>Votos <span className="font-normal opacity-60">{votos.length}</span></Aba>
          </nav>
          <RolagemLateral como="nav" aria-label="Temas" externa="min-w-0 flex-1" className="flex px-2">
            <Aba href={link({})} ativa={!votosAberta && !mandatoAberta && !tema}>Todas</Aba>
            {porTema.map(([slug, n]) => (
              <Aba key={slug} href={link({ tema: slug })} ativa={!votosAberta && !mandatoAberta && tema === slug}>{nomeTema(slug)} <span className="font-normal opacity-60">{n}</span></Aba>
            ))}
          </RolagemLateral>
        </div>
      </header>

      {mandatoAberta ? (
        // O cabeçalho e as abas ficam na tela; só a aba espera a Casa responder.
        <Suspense key="mandato" fallback={<MandatoEsqueleto />}>
          <Mandato casa={p.casa} id={p.id} tribuna={{
            citacoes: citacoes.length,
            votos: votos.length,
            diferentes: votos.filter((v) => v.voto !== 'ausente' && seguiuOrientacao(v.voto, v.orientacao) === false).length,
          }} />
        </Suspense>
      ) : votosAberta ? (
        votos.length === 0 ? (
          <div role="status" className="alert alert-soft">
            Ainda não há votos {p.casa === 'camara' ? 'deste deputado' : 'deste senador'} em projetos acompanhados pelo Tribuna.
          </div>
        ) : (
          <ul className="-mx-4 -mt-4">
            {votos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((v) => <ItemVoto key={v.votacao.id} v={v} />)}
          </ul>
        )
      ) : (
        <>
          {lista.length === 0 && <div role="alert" className="alert alert-soft">Nenhuma citação deste parlamentar sobre esse tema.</div>}
          {/* Sem borda em cima: a linha das abas já separa. */}
          <div className="-mx-4 -mt-4">
            {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((c) => (
              <Card key={c.id} c={c} temas={temas} />
            ))}
          </div>
        </>
      )}
      {!mandatoAberta && <Paginacao pagina={pagina} paginas={paginas} url={(n) => link({ votos: votosAberta, tema, pagina: n })} />}
    </div>
  );
}

const VOTO: Record<VotoDoParlamentar['voto'], { nome: string; cor: string }> = {
  sim: { nome: 'Sim', cor: COR_VOTO.sim },
  nao: { nome: 'Não', cor: COR_VOTO.nao },
  abstencao: { nome: 'Abstenção', cor: COR_VOTO.abstencao },
  obstrucao: { nome: 'Obstrução', cor: COR_VOTO.outro },
  ausente: { nome: 'Ausente', cor: COR_VOTO.ausente },
  outro: { nome: 'Outro', cor: COR_VOTO.outro },
};

// Um voto numa votação principal: voto, data, projeto, resultado e a orientação do partido (da época).
function ItemVoto({ v }: { v: VotoDoParlamentar }) {
  const { votacao: vt, projeto: pr } = v;
  const diferente = v.voto !== 'ausente' && seguiuOrientacao(v.voto, v.orientacao) === false;
  const nomeVoto = v.voto === 'outro' && v.oficial ? v.oficial : VOTO[v.voto].nome;
  return (
    <li className="relative flex gap-3 border-b border-base-300 px-4 py-3 hover:bg-base-200/40">
      <span className={`mt-1.5 size-3 shrink-0 rounded-full ${VOTO[v.voto].cor}`} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-bold">{nomeVoto}</span>
          <Link href={urlVotacao(pr, vt.casa, vt.idOficial)} className="font-semibold after:absolute after:inset-0">
            {nomeProjeto(pr)}{pr.apelido ? ` · ${pr.apelido}` : ''}
          </Link>
        </p>
        <p className="text-sm text-base-content/70">
          {quando(vt)} · {tituloVotacao(pr.sigla, vt)}{vt.nominal ? ` (${vt.sim} a ${vt.nao})` : ''}
        </p>
        {(v.orientacao || diferente) && (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            {v.orientacao && <span className="text-base-content/70">{v.partido} orientou: {v.orientacao}</span>}
            {diferente && <span className="badge badge-warning badge-soft badge-sm">votou diferente do partido</span>}
          </p>
        )}
      </div>
    </li>
  );
}
