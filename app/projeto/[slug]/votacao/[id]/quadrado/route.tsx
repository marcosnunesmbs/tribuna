import { CACHE_IMAGEM, imagemDoResultado } from '@/lib/og';
import { carregarVotacaoLeve, dadosDaImagem } from '../../../carregar';
import { slugProjeto } from '@/scripts/votacoes.mjs';

// Imagem quadrada 1080×1080 do resultado, para baixar (Instagram, stories, status).
export async function GET(_: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { projeto, votacao } = await carregarVotacaoLeve(slug, id);
  return imagemDoResultado(await dadosDaImagem(projeto, votacao), { width: 1080, height: 1080 }, {
    headers: {
      'Cache-Control': CACHE_IMAGEM,
      'Content-Disposition': `attachment; filename="tribuna-${slugProjeto(projeto)}-${votacao.casa}-${votacao.dataHora.slice(0, 10)}.png"`,
    },
  });
}
