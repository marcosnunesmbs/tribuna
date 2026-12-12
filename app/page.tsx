import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { carregarFeed } from '@/lib/dados';
import { LOTE, fatiar, misturar, quantasMostrar } from '@/lib/feed.mjs';
import { CAMPOS } from '@/lib/filtros';
import { Card } from './Card';
import { CarregarMais } from './componentes/CarregarMais';
import { FocoAoCarregar } from './componentes/FocoAoCarregar';
import { diasDasNovidades, montarStories } from './componentes/stories/montar';
import { Novidades } from './componentes/stories/Novidades';
import { CardResultado } from './componentes/votacoes/CardResultado';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

// Só a home sem parâmetros é indexada; com mais citações carregadas, aponta para "/" e deixa seguir os links.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  return { alternates: { canonical: '/' }, ...(texto(sp.mostrar) && { robots: { index: false, follow: true } }) };
}

export default async function Feed({ searchParams }: Props) {
  const sp = await searchParams;
  // Endereços de antes do menu: a busca mudou para /busca e a paginação virou "Carregar mais".
  const filtros = CAMPOS.filter((k) => texto(sp[k]));
  const paginaAntiga = Math.floor(Number(texto(sp.pagina)));
  if (filtros.length > 0) {
    const params = new URLSearchParams(filtros.map((k) => [k, texto(sp[k]) as string]));
    if (texto(sp.pagina)) params.set('pagina', texto(sp.pagina) as string);
    permanentRedirect(`/busca?${params}`);
  }
  if (texto(sp.pagina) !== undefined) permanentRedirect(paginaAntiga > 1 ? `/?mostrar=${paginaAntiga * 20}` : '/');

  // Publicações: citações e resultados de votação publicados, pela data (regras em lib/feed.mjs).
  const { citacoes, temas, resultados } = await carregarFeed();
  const publicacoes = misturar(citacoes, resultados);
  const mostrar = Math.min(quantasMostrar(texto(sp.mostrar)), Math.max(LOTE, publicacoes.length));
  const { visiveis, temMais } = fatiar(publicacoes, mostrar);
  const dias = await diasDasNovidades();

  return (
    <div className="flex flex-col gap-4">
      {/* Novidades deste navegador (só citações). "Carregar mais" não refaz a faixa: a navegação mantém o estado. */}
      <Novidades stories={montarStories(citacoes, temas, dias)} dias={dias} />
      {publicacoes.length === 0 && <div role="alert" className="alert alert-soft">Nenhuma citação publicada ainda.</div>}
      <div className="-mx-4 border-t border-base-300">
      {visiveis.map((p, i) => (
        // Âncora de cada posição: depois de "Carregar mais", o foco vai para a primeira nova.
        <div key={p.tipo === 'citacao' ? p.item.id : `r${p.item.id}`} id={`c-${i + 1}`} tabIndex={-1}
          className="scroll-mt-16 -outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary">
          {p.tipo === 'citacao' ? <Card c={p.item} temas={temas} /> : <CardResultado r={p.item} />}
        </div>
      ))}
      </div>
      <FocoAoCarregar mostrando={mostrar} />
      {temMais ? (
        <CarregarMais href={`/?mostrar=${mostrar + LOTE}`} />
      ) : (
        publicacoes.length > LOTE && (
          <p className="text-center text-sm text-base-content/60">
            Não há mais citações. <Link href="/busca" className="link">Buscar</Link>
          </p>
        )
      )}
    </div>
  );
}
