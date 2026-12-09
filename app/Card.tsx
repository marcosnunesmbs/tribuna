import Link from 'next/link';
import { Citacao, Tema, formatarData, nomeCasa } from '@/lib/dados';

export function Card({ c, temas }: { c: Citacao; temas: Tema[] }) {
  const assistir = c.linkSessao ?? c.linkVideo;
  return (
    <article>
      <blockquote>“{c.trecho}”</blockquote>
      <p className="autor">
        <Link href={`/?parlamentar=${c.parlamentarId}`}>{c.parlamentar}</Link> · {c.partido}-{c.uf} ·{' '}
        {nomeCasa(c.casa)} · {formatarData(c.data)}
      </p>
      <p className="temas">
        {c.temas.map((slug) => (
          <Link key={slug} href={`/?tema=${slug}`}>{temas.find((t) => t.slug === slug)?.nome ?? slug}</Link>
        ))}
      </p>
      <p className="acoes">
        <Link href={`/citacao/${c.id}`}>Ver contexto</Link>
        {assistir && <a href={assistir} target="_blank" rel="noreferrer">Assistir à sessão ↗</a>}
      </p>
    </article>
  );
}
