import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { carregar } from '@/lib/dados';
import { Card } from '../../Card';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };

async function achar(params: Props['params']) {
  const { id } = await params;
  const dados = await carregar();
  const c = dados.citacoes.find((x) => x.id === id);
  if (!c) notFound();
  return { c, temas: dados.temas };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { c } = await achar(params);
  const title = `${c.parlamentar} (${c.partido}-${c.uf})`;
  return { title, description: c.trecho, openGraph: { title, description: c.trecho, type: 'article' } };
}

export default async function Pagina({ params }: Props) {
  const { c, temas } = await achar(params);
  return (
    <>
      <p><Link href="/">← Voltar ao feed</Link></p>
      <Card c={c} temas={temas} />
      <h2>Parágrafo completo</h2>
      <p>{c.contexto}</p>
      <p className="acoes">
        {c.linkTranscricao && <a href={c.linkTranscricao} target="_blank" rel="noreferrer">Transcrição oficial ↗</a>}
        {c.linkVideo && <a href={c.linkVideo} target="_blank" rel="noreferrer">Sessão no YouTube ↗</a>}
      </p>
    </>
  );
}
