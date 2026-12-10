import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { carregar } from '@/lib/dados';
import { CAMPOS } from '@/lib/filtros';
import { Card } from './Card';
import { FocoAoCarregar } from './componentes/FocoAoCarregar';
import { diasDasNovidades, montarStories } from './componentes/stories/montar';
import { Novidades } from './componentes/stories/Novidades';

export const dynamic = 'force-dynamic';
const LOTE = 5;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

// Quantas citações mostrar: múltiplo de 5, no mínimo 5; inválido volta a 5.
function quantasMostrar(valor: string | undefined) {
  const n = Math.floor(Number(valor));
  return Number.isFinite(n) && n >= 1 ? Math.ceil(n / LOTE) * LOTE : LOTE;
}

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

  const { citacoes, temas } = await carregar();
  const mostrar = Math.min(quantasMostrar(texto(sp.mostrar)), Math.max(LOTE, citacoes.length));
  const dias = await diasDasNovidades();

  return (
    <div className="flex flex-col gap-4">
      {/* Novidades deste navegador. "Carregar mais" não refaz a faixa: a navegação mantém o estado. */}
      <Novidades stories={montarStories(citacoes, temas, dias)} dias={dias} />
      {citacoes.length === 0 && <div role="alert" className="alert alert-soft">Nenhuma citação publicada ainda.</div>}
      <div className="-mx-4 border-t border-base-300">
      {citacoes.slice(0, mostrar).map((c, i) => (
        // Âncora de cada posição: depois de "Carregar mais", o foco vai para a primeira nova.
        <div key={c.id} id={`c-${i + 1}`} tabIndex={-1} className="scroll-mt-16 -outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary">
          <Card c={c} temas={temas} />
        </div>
      ))}
      </div>
      <FocoAoCarregar mostrando={mostrar} />
      {citacoes.length > mostrar ? (
        <Link href={`/?mostrar=${mostrar + LOTE}`} scroll={false} replace className="btn self-center">
          Carregar mais
        </Link>
      ) : (
        citacoes.length > LOTE && (
          <p className="text-center text-sm text-base-content/60">
            Não há mais citações. <Link href="/busca" className="link">Buscar</Link>
          </p>
        )
      )}
    </div>
  );
}
