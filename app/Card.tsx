import Link from 'next/link';
import { Avatar } from '@/app/componentes/Avatar';
import { doEstado } from '@/lib/ufs';
import { Compartilhar } from '@/app/componentes/Compartilhar';
import { ObservarVisto } from '@/app/componentes/vistos';
import { linksDeCompartilhamento } from '@/lib/compartilhar.mjs';
import { URL_SITE, urlParlamentar, urlPartido, urlTema, urlUf } from '@/lib/site';
import { Citacao, Tema, dataDaFala, linkNoPonto, minutagem, nomeCasa } from '@/lib/dados';

type Props = {
  c: Citacao;
  temas: Tema[];
  // Na própria página da citação o "Ver contexto" não faz sentido: o contexto já está ali.
  naPagina?: boolean;
};

// Nome do link do texto oficial em cada Casa.
export const rotuloTexto = (c: Citacao) => (c.casa === 'camara' ? 'Notas taquigráficas' : 'Texto do pronunciamento');

export function Card({ c, temas, naPagina = false }: Props) {
  const video = linkNoPonto(c);
  const paginaParlamentar = urlParlamentar(c.casa, c.parlamentarId, c.parlamentar);
  // Ficar 2 s na tela conta como visto (só no navegador; tira a citação da faixa de novidades).
  return (
    <ObservarVisto id={c.id}>
    <article className="card border border-base-300 bg-base-100">
      <div className="card-body gap-3">
        <blockquote className="border-l-4 border-primary pl-4 font-serif text-lg leading-relaxed sm:text-xl">
          “{c.trecho}”
        </blockquote>
        <div className="flex items-center gap-3">
          <Link href={paginaParlamentar} tabIndex={-1} aria-hidden="true">
            <Avatar casa={c.casa} id={c.parlamentarId} nome={c.parlamentar} tamanho={44} />
          </Link>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-base-content/70">
            <Link href={paginaParlamentar} className="link link-hover font-semibold text-base-content">
              {c.parlamentar}
            </Link>
            <span>
              <Link href={urlPartido(c.partido)} className="link link-hover" title={`Citações do ${c.partido}`}>{c.partido}</Link>-
              <Link href={urlUf(c.uf)} className="link link-hover" title={`Citações de parlamentares ${doEstado(c.uf)}`}>{c.uf}</Link>
            </span>
            <span className={`badge badge-sm ${c.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(c.casa)}</span>
            <span className="basis-full sm:basis-auto">
              <time dateTime={c.data}>{dataDaFala(c)}</time>
              {c.segundoVideo != null && <> · aos {minutagem(c.segundoVideo)} do vídeo</>}
            </span>
          </div>
        </div>
        {c.temas.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {c.temas.map((slug) => (
              <Link key={slug} href={urlTema(slug)} className="badge badge-outline badge-sm hover:badge-primary">
                {temas.find((t) => t.slug === slug)?.nome ?? slug}
              </Link>
            ))}
          </div>
        )}
        {c.motivo && c.motor && c.motor !== 'palavras-chave' && (
          <p className="text-sm text-base-content/70">
            <span className="font-semibold text-base-content">Por que esta fala:</span> {c.motivo}{' '}
            <span className="text-xs text-base-content/50" title={`Modelo: ${c.motor}`}>(análise automática, aprovada por um editor)</span>
          </p>
        )}
        <div className="card-actions items-center gap-x-4 gap-y-1 text-sm">
          {!naPagina && <Link href={`/citacao/${c.id}`} className="link link-primary">Ver contexto</Link>}
          {c.linkTrechoVideo && (
            <a href={c.linkTrechoVideo} target="_blank" rel="noreferrer" className="link link-primary">Assistir à fala ↗</a>
          )}
          {video && (
            <a href={video} target="_blank" rel="noreferrer" className="link link-primary">
              {c.linkTrechoVideo
                ? 'Sessão completa ↗'
                : c.segundoVideo != null ? `Assistir a partir de ${minutagem(c.segundoVideo)} ↗` : 'Assistir à sessão ↗'}
            </a>
          )}
          {!video && c.linkSessao && (
            <a href={c.linkSessao} target="_blank" rel="noreferrer" className="link link-primary">Página da sessão ↗</a>
          )}
          {!naPagina && c.linkTranscricao && (
            <a href={c.linkTranscricao} target="_blank" rel="noreferrer" className="link link-primary">{rotuloTexto(c)} ↗</a>
          )}
          <Compartilhar
            id={c.id}
            links={linksDeCompartilhamento(c, URL_SITE)}
            titulo={`${c.parlamentar} (${c.partido}-${c.uf})`}
            imagem={`/citacao/${c.id}/quadrado`}
          />
        </div>
      </div>
    </article>
    </ObservarVisto>
  );
}
