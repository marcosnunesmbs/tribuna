import { TAMANHO_OG } from '@/lib/og';
import { imagemDoGrupo } from '../../_grupo/imagem';

export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Nome e número de citações de parlamentares';

export default async function Imagem({ params }: { params: Promise<{ uf: string }> }) {
  return imagemDoGrupo('uf', (await params).uf);
}
