import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { buscarPublicada } from '@/lib/dados';
import { contar, ipDe } from '@/lib/contagem';
import { redeDaPrevia } from '@/lib/estatisticas.mjs';
import { CACHE_IMAGEM, TAMANHO_OG, imagemDaCitacao } from '@/lib/og';

// Cartão de compartilhamento de uma citação (Bluesky, X, Telegram, WhatsApp...).
// Layout em lib/og.tsx, o mesmo da imagem quadrada para baixar (./quadrado).
export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Citação literal com nome, partido e foto oficial do parlamentar';

export default async function Imagem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await buscarPublicada(id);
  if (!c) notFound();
  // Robô de prévia de uma rede buscando o card: sinal de que o link foi colado lá (tendência, não total,
  // porque as redes guardam a prévia). Não espera a gravação.
  const h = await headers();
  const rede = redeDaPrevia(h.get('user-agent') ?? '');
  if (rede) void contar({ evento: 'previa', pagina: 'citacao', alvo: c.id, canal: rede }, ipDe(h)).catch(() => {});
  return imagemDaCitacao(c, size, { headers: { 'Cache-Control': CACHE_IMAGEM } });
}
