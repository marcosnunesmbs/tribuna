import { headers } from 'next/headers';
import { contar, ipDe } from '@/lib/contagem';
import { redeDaPrevia } from '@/lib/estatisticas.mjs';
import { CACHE_IMAGEM, TAMANHO_OG, imagemDoResultado } from '@/lib/og';
import { carregarVotacaoLeve, dadosDaImagem } from '../../carregar';

// Prévia da votação nas redes: o placar e o título do resultado (o publicado pelo admin, quando houver).
// Layout em lib/og.tsx, o mesmo da imagem quadrada para baixar (./quadrado).
export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Resultado da votação com o placar de votos Sim e Não';

export default async function Imagem({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { projeto, votacao } = await carregarVotacaoLeve(slug, id);
  const h = await headers();
  const rede = redeDaPrevia(h.get('user-agent') ?? '');
  if (rede) void contar({ evento: 'previa', pagina: 'votacao', alvo: `${votacao.casa}-${votacao.idOficial}`, canal: rede }, ipDe(h)).catch(() => {});
  return imagemDoResultado(await dadosDaImagem(projeto, votacao), size, { headers: { 'Cache-Control': CACHE_IMAGEM } });
}
