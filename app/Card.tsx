import Link from 'next/link';
import { Avatar } from '@/app/componentes/Avatar';
import { doEstado } from '@/lib/ufs';
import { Compartilhar } from '@/app/componentes/Compartilhar';
import { ObservarVisto } from '@/app/componentes/vistos';
import { linksDeCompartilhamento } from '@/lib/compartilhar.mjs';
import { URL_SITE, urlParlamentar, urlPartido, urlProjeto, urlTema, urlUf } from '@/lib/site';
import { Citacao, Tema, dataDaFala, linkNoPonto, minutagem, nomeCasa } from '@/lib/dados';
import type { Achado } from '@/lib/filtros';
import { Marcado } from '@/app/componentes/Marcado';

type Props = {
  c: Citacao;
  temas: Tema[];
  // Na própria página da citação o "Ver contexto" não faz sentido: o contexto já está ali.
  naPagina?: boolean;
  // Na busca: palavras a marcar na citação e, se alguma só aparece no parágrafo, um recorte dele.
  achado?: Achado;
};

// Nome do link do texto oficial em cada Casa.
export const rotuloTexto = (c: Citacao) => (c.casa === 'camara' ? 'Notas taquigráficas' : 'Texto do pronunciamento');

// Ícones das ações do cartão (traço simples, na cor do texto).
const ICONE = {
  contexto: <><path d="M4 5h16M4 10h16M4 15h10" /><path d="M4 20h7" /><circle cx="17.5" cy="17.5" r="2.5" /><path d="m19.5 19.5 2 2" /></>,
  fala: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" /></>,
  sessao: <><rect x="3" y="5" width="18" height="12" rx="2" /><path d="m10 8.5 4.5 2.5-4.5 2.5zM8 21h8" /></>,
  pagina: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  texto: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
};

// Botão de ação sem borda, só o ícone (e a minutagem, quando há), com legenda ao passar o mouse.
// Externo abre em nova aba; a legenda e o nome acessível avisam.
function Acao({ href, legenda, icone, interno = false, extra }: {
  href: string; legenda: string; icone: React.ReactNode; interno?: boolean; extra?: string;
}) {
  const nome = interno ? legenda : `${legenda} (abre em nova aba)`;
  const classe = `tooltip tooltip-bottom btn btn-ghost btn-sm rounded-full px-2 font-normal text-base-content/60 hover:bg-primary/10 hover:text-primary ${extra ? 'gap-1' : 'btn-square'}`;
  const conteudo = (
    <>
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icone}</svg>
      {extra && <span className="text-xs tabular-nums" aria-hidden="true">{extra}</span>}
    </>
  );
  return interno
    ? <Link href={href} className={classe} data-tip={legenda} aria-label={nome}>{conteudo}</Link>
    : <a href={href} target="_blank" rel="noreferrer" className={classe} data-tip={`${legenda} ↗`} aria-label={nome}>{conteudo}</a>;
}

export function Card({ c, temas, naPagina = false, achado }: Props) {
  const video = linkNoPonto(c);
  const paginaParlamentar = urlParlamentar(c.casa, c.parlamentarId, c.parlamentar);
  // Ficar 2 s na tela conta como visto (só no navegador; tira a citação da faixa de novidades).
  return (
    <ObservarVisto id={c.id}>
    <article className="flex gap-3 border-b border-base-300 px-4 py-4">
      <Link href={paginaParlamentar} tabIndex={-1} aria-hidden="true" className="shrink-0">
        <Avatar casa={c.casa} id={c.parlamentarId} nome={c.parlamentar} tamanho={44} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-base-content/70">
          <Link href={paginaParlamentar} className="link link-hover font-semibold text-base-content">
            {c.parlamentar}
          </Link>
          <span>
            <Link href={urlPartido(c.partido)} className="link link-hover" title={`Citações do ${c.partido}`}>{c.partido}</Link>-
            <Link href={urlUf(c.uf)} className="link link-hover" title={`Citações de parlamentares ${doEstado(c.uf)}`}>{c.uf}</Link>
          </span>
          <span className={`badge badge-xs ${c.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(c.casa)}</span>
          <span className="basis-full">
            <time dateTime={c.data}>{dataDaFala(c)}</time>
            {c.segundoVideo != null && <> · aos {minutagem(c.segundoVideo)} do vídeo</>}
          </span>
        </div>
        <blockquote className="font-serif text-lg leading-relaxed sm:text-xl">
          “<Marcado texto={c.trecho} marcas={achado?.trecho} />”
        </blockquote>
        {achado?.contexto && (
          <div className="rounded-box border border-dashed border-base-300 px-3 py-2 text-sm">
            <p className="mb-1 text-xs font-semibold text-base-content/60">Encontrado no contexto da fala:</p>
            <p className="font-serif text-base-content/80"><Marcado texto={achado.contexto.texto} marcas={achado.contexto.marcas} /></p>
          </div>
        )}
        {(c.temas.length > 0 || c.projetos.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {c.projetos.map((p) => (
              <Link key={p.id} href={urlProjeto(p)} title={`${p.sigla} ${p.numero}/${p.ano}`}
                className="badge badge-soft badge-neutral badge-sm hover:badge-primary">
                {p.apelido || `${p.sigla} ${p.numero}/${p.ano}`}
              </Link>
            ))}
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
        <div className="-ml-2 flex items-center gap-1">
          {!naPagina && <Acao href={`/citacao/${c.id}`} legenda="Ver contexto da fala" icone={ICONE.contexto} interno />}
          {c.linkTrechoVideo && <Acao href={c.linkTrechoVideo} legenda="Assistir à fala" icone={ICONE.fala} />}
          {video && (
            <Acao href={video} icone={ICONE.sessao}
              legenda={c.linkTrechoVideo
                ? 'Sessão completa'
                : c.segundoVideo != null ? `Assistir a partir de ${minutagem(c.segundoVideo)}` : 'Assistir à sessão'}
              extra={!c.linkTrechoVideo && c.segundoVideo != null ? minutagem(c.segundoVideo) : undefined} />
          )}
          {!video && c.linkSessao && <Acao href={c.linkSessao} legenda="Página da sessão" icone={ICONE.pagina} />}
          {!naPagina && c.linkTranscricao && <Acao href={c.linkTranscricao} legenda={rotuloTexto(c)} icone={ICONE.texto} />}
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
