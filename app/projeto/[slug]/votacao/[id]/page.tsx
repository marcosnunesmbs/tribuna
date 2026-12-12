import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buscarVotacao, nomeCasa } from '@/lib/dados';
import { GRUPOS } from '@/lib/explorador.mjs';
import { linksDoResultado } from '@/lib/compartilhar.mjs';
import { OG_BASE, URL_SITE, urlProjeto, urlVotacao } from '@/lib/site';
import { Compartilhar } from '../../../../componentes/Compartilhar';
import { ContarAbertura } from '../../../../componentes/ContarAbertura';
import { BarraPlacar } from '../../../../componentes/votacoes/BarraPlacar';
import { Explorador, type Visao } from '../../../../componentes/votacoes/Explorador';
import { carregarProjeto, lerIdVotacao, nomeProjeto, nomeVotante, quando, tituloVotacao } from '../../carregar';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const carregarVotacao = async (slug: string, id: string) => {
  const ref = lerIdVotacao(id);
  if (!ref) notFound();
  const { projeto: p } = await carregarProjeto(slug, `/votacao/${id}`);
  const dados = await buscarVotacao(p.sigla, p.numero, p.ano, ref.casa, ref.idOficial);
  if (!dados) notFound();
  return dados;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, id } = await params;
  const { projeto: p, votacao: v } = await carregarVotacao(slug, id);
  const url = urlVotacao(p, v.casa, v.idOficial);
  const t = tituloVotacao(p.sigla, v);
  const title = `${nomeProjeto(p)}: ${t[0].toLowerCase()}${t.slice(1)}. Quem votou`;
  const description = v.nominal && !v.secreta
    ? `${v.sim} votos Sim e ${v.nao} Não. Veja o voto de cada ${nomeVotante(v.casa)}, por partido e por estado.`
    : v.descricao.slice(0, 200);
  return {
    title,
    description,
    alternates: { canonical: url },
    ...(v.comVotos || !v.nominal ? {} : { robots: { index: false, follow: true } }),
    openGraph: { ...OG_BASE, type: 'website', url, title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const texto = (x: string | string[] | undefined) => (typeof x === 'string' ? x : '');

export default async function PaginaVotacao({ params, searchParams }: Props) {
  const { slug, id } = await params;
  const sp = await searchParams;
  const { projeto: p, votacao: v, votos, orientacoes, perfis } = await carregarVotacao(slug, id);

  const ver = (['voto', 'partido', 'lista'] as const).find((x) => x === sp.ver) ?? 'voto';
  const voto = GRUPOS.find((g) => g === sp.voto) ?? '';

  return (
    <div className="flex flex-col gap-6">
      <ContarAbertura pagina="votacao" alvo={`${v.casa}-${v.idOficial}`} />
      <header className="flex flex-col gap-2">
        <Link href={urlProjeto(p)} className="link link-hover self-start text-sm text-base-content/70">
          ← {nomeProjeto(p)}{p.apelido ? ` · ${p.apelido}` : ''}
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={`badge badge-sm ${v.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(v.casa)}</span>
          <span className="text-base-content/70">{quando(v)}</span>
          {v.secreta && <span className="badge badge-ghost badge-sm">voto secreto</span>}
          <Compartilhar id={`${v.casa}-${v.idOficial}`} pagina="votacao" titulo={tituloVotacao(p.sigla, v)}
            links={linksDoResultado({ caminho: urlVotacao(p, v.casa, v.idOficial), titulo: tituloVotacao(p.sigla, v), sigla: p.sigla,
              numero: p.numero, ano: p.ano, casa: v.casa, aprovada: v.aprovada, sim: v.sim, nao: v.nao }, URL_SITE)}
            imagem={`${urlVotacao(p, v.casa, v.idOficial)}/quadrado`} />
        </div>
        <h1 className={`font-serif text-2xl font-bold leading-tight ${v.aprovada ? 'text-success' : v.aprovada === false ? 'text-error' : ''}`}>
          {tituloVotacao(p.sigla, v)}
        </h1>
        <p className="text-base-content/80">{v.descricao}</p>
        {v.linkOficial && (
          <a href={v.linkOficial} target="_blank" rel="noreferrer" className="link link-primary self-start text-sm">
            Votação no site {v.casa === 'camara' ? 'da Câmara' : 'do Senado'} ↗
          </a>
        )}
      </header>

      {v.nominal && <BarraPlacar p={v} quorum={v.quorum} rotulo="Placar" />}

      {!v.nominal ? (
        <p className="alert">Votação simbólica: o resultado é anunciado pela Mesa, sem registro do voto de cada {nomeVotante(v.casa)}.</p>
      ) : v.secreta ? (
        <p className="alert">Votação secreta: só os totais são públicos.</p>
      ) : !v.comVotos ? (
        <p className="alert">
          O Tribuna guarda o voto de cada {nomeVotante(v.casa)} só nas votações do texto principal e da redação final.
          {v.linkOficial ? ' Os votos desta estão no site oficial (link acima).' : ''}
        </p>
      ) : (
        <Explorador
          key={v.id}
          casa={v.casa}
          votos={votos}
          orientacoes={orientacoes}
          perfis={perfis}
          inicial={{ ver: ver as Visao, voto, partido: texto(sp.partido), uf: texto(sp.uf).toUpperCase(), q: texto(sp.q) }}
        />
      )}
    </div>
  );
}
