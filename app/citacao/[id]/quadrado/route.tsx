import { buscarPublicada, formatarData } from '@/lib/dados';
import { CACHE_IMAGEM, imagemDaCitacao } from '@/lib/og';
import { slugificar } from '@/lib/site';

// Imagem quadrada 1080×1080 da citação, para baixar (Instagram, stories, status).
// Mesmo conteúdo do cartão de compartilhamento; só citação publicada.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await buscarPublicada(id);
  if (!c) return new Response('Não encontrado', { status: 404 });
  const dia = formatarData(c.data).split('/').reverse().join('-');
  return imagemDaCitacao(c, { width: 1080, height: 1080 }, {
    headers: {
      'Cache-Control': CACHE_IMAGEM,
      'Content-Disposition': `attachment; filename="tribuna-${slugificar(c.parlamentar)}-${dia}.png"`,
    },
  });
}
