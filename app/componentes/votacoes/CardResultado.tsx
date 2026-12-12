// Resultado de votação publicado pelo admin, no feed entre as citações: Casa, data e hora, título, placar
// (com quórum e números escritos), como votaram as três maiores bancadas, "Ver quem votou" e compartilhar.
import Link from 'next/link';
import type { ResultadoPublico } from '@/lib/dados';
import { linksDoResultado } from '@/lib/compartilhar.mjs';
import { URL_SITE, urlProjeto, urlVotacao } from '@/lib/site';
import { nomeProjeto, quando } from '../../projeto/[slug]/carregar';
import { Compartilhar } from '../Compartilhar';
import { BarraPlacar } from './BarraPlacar';

export function CardResultado({ r }: { r: ResultadoPublico }) {
  const { votacao: v, projeto: p } = r;
  const caminho = urlVotacao(p, v.casa, v.idOficial);
  const links = linksDoResultado({ caminho, titulo: r.titulo, sigla: p.sigla, numero: p.numero, ano: p.ano,
    casa: v.casa, aprovada: v.aprovada, sim: v.sim, nao: v.nao }, URL_SITE);
  const camara = v.casa === 'camara';

  return (
    <article className="flex gap-3 border-b border-base-300 px-4 py-4">
      {/* No lugar da foto: o martelo na cor da Casa. */}
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${camara ? 'bg-primary text-primary-content' : 'bg-secondary text-secondary-content'}`}
        aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m14 4 6 6M11 7l6 6M12.5 5.5l-4 4M18.5 11.5l-4 4M10 11l-7 7M3 21h10" />
        </svg>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div>
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-base-content/70">
            <span className="font-semibold text-base-content">Votação {camara ? 'na Câmara' : 'no Senado'}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={v.dataHora}>{quando(v)}</time>
          </p>
          <Link href={urlProjeto(p)} className="link-hover text-sm text-base-content/70">
            {nomeProjeto(p)}{p.apelido ? ` · ${p.apelido}` : ''}
          </Link>
        </div>
        <h2 className={`font-serif text-xl font-bold leading-snug ${v.aprovada ? 'text-success' : v.aprovada === false ? 'text-error' : ''}`}>
          <Link href={caminho}>{r.titulo}</Link>
        </h2>
        {v.nominal && <BarraPlacar p={v} quorum={v.quorum} rotulo={r.titulo} />}
        {r.partidos.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-sm" aria-label="Maiores bancadas">
            {r.partidos.map((b) => (
              <li key={b.partido} className="tabular-nums">
                <span className="font-semibold">{b.partido}</span>{' '}
                <span className="text-base-content/70">{b.sim} Sim · {b.nao} Não{b.outros ? ` · ${b.outros} outros/ausentes` : ''}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="-ml-2 flex items-center gap-1">
          {v.comVotos && <Link href={caminho} className="btn btn-ghost btn-sm rounded-full font-normal text-primary">Ver quem votou →</Link>}
          <Compartilhar id={`${v.casa}-${v.idOficial}`} pagina="votacao" links={links} titulo={r.titulo} imagem={`${caminho}/quadrado`} />
        </div>
      </div>
    </article>
  );
}
