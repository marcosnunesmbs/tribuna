import type { Metadata } from 'next';
import { PaginaGrupo, metadadosDoGrupo } from '../../_grupo/Pagina';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ sigla: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return metadadosDoGrupo('partido', (await params).sigla);
}

export default async function Pagina({ params, searchParams }: Props) {
  const [{ sigla }, sp] = await Promise.all([params, searchParams]);
  return <PaginaGrupo tipo="partido" segmento={sigla} sp={sp} />;
}
