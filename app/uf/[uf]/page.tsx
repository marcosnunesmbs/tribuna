import type { Metadata } from 'next';
import { PaginaGrupo, metadadosDoGrupo } from '../../_grupo/Pagina';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ uf: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return metadadosDoGrupo('uf', (await params).uf);
}

export default async function Pagina({ params, searchParams }: Props) {
  const [{ uf }, sp] = await Promise.all([params, searchParams]);
  return <PaginaGrupo tipo="uf" segmento={uf} sp={sp} />;
}
