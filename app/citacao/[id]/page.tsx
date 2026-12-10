import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buscarPublicada, carregarTemas, dataDaFala, nomeCasa } from '@/lib/dados';
import { OG_BASE } from '@/lib/site';
import { Card, rotuloTexto } from '../../Card';
import { JsonLd, citacao } from '../../componentes/JsonLd';
import { ContarAbertura } from '../../componentes/ContarAbertura';
import { MarcarVistaAoAbrir } from '../../componentes/vistos';

// Destaca a citação dentro do parágrafo (o trecho é literal, então está lá).
function destacar(contexto: string, trecho: string) {
  const i = contexto.indexOf(trecho);
  if (i < 0) return contexto;
  return <>{contexto.slice(0, i)}<mark>{trecho}</mark>{contexto.slice(i + trecho.length)}</>;
}

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };

async function achar(params: Props['params']) {
  const { id } = await params;
  const c = await buscarPublicada(id);
  if (!c) notFound();
  return { c, temas: await carregarTemas() };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { c } = await achar(params);
  // Título: quem falou. Descrição: a citação literal, inteira, com data e Casa.
  const title = `${c.parlamentar} (${c.partido}-${c.uf})`;
  const description = `“${c.trecho}” — ${nomeCasa(c.casa)}, ${dataDaFala(c)}`;
  const url = `/citacao/${c.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...OG_BASE,
      type: 'article',
      url,
      title,
      description,
      publishedTime: `${c.data.slice(0, 16)}:00-03:00`,
      section: nomeCasa(c.casa),
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function Pagina({ params }: Props) {
  const { c, temas } = await achar(params);
  return (
    <div className="flex flex-col gap-4">
      <JsonLd dados={citacao(c, temas)} />
      <ContarAbertura pagina="citacao" alvo={c.id} />
      <MarcarVistaAoAbrir id={c.id} />
      <Link href="/" className="btn btn-ghost btn-sm self-start">← Voltar ao feed</Link>
      <div className="-mx-4 border-t border-base-300">
        <Card c={c} temas={temas} naPagina />
      </div>
      <section className="card border border-base-300 bg-base-100">
        <div className="card-body gap-3">
          <h2 className="card-title font-serif">Parágrafo completo</h2>
          <p className="font-serif leading-relaxed">{destacar(c.contexto, c.trecho)}</p>
          <h3 className="mt-2 text-sm font-semibold">Fonte oficial</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {c.linkTranscricao && (
              <li>
                <a href={c.linkTranscricao} target="_blank" rel="noreferrer" className="link link-primary">{rotuloTexto(c)} ↗</a>
                <span className="text-base-content/60"> — texto integral da fala, publicado no mesmo dia</span>
              </li>
            )}
            {c.linkDiario && (
              <li>
                <a href={c.linkDiario} target="_blank" rel="noreferrer" className="link link-primary">
                  Diário {c.casa === 'camara' ? 'da Câmara' : 'do Senado'} ↗
                </a>
                <span className="text-base-content/60"> — versão impressa; pode levar alguns dias para ser publicada</span>
              </li>
            )}
            {c.linkSessao && (
              <li><a href={c.linkSessao} target="_blank" rel="noreferrer" className="link link-primary">Página da sessão ↗</a></li>
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}
