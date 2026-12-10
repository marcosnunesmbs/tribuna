import { ImageResponse } from 'next/og';
import { Faixa, Marca, PAPEL, TAMANHO_OG, TINTA, fontes } from '@/lib/og';
import { CORES_CLARO } from '@/app/componentes/Simbolo';
import { carregarTema, contagem, rotuloTipo } from './carregar';

// Cartão de compartilhamento da página do tema: nome do tema e quantas falas e parlamentares.
export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Nome do tema e número de citações de parlamentares';

const tamanhoDoNome = (n: number) => (n <= 14 ? 104 : n <= 24 ? 88 : n <= 40 ? 70 : 56);

export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { tema: t, citacoes, parlamentares } = await carregarTema(slug);
  const lista = await fontes();

  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <Faixa />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', padding: '0 88px', gap: 18 }}>
          <div style={{ fontSize: 32, color: CORES_CLARO.camara, fontWeight: 600 }}>{rotuloTipo(t.tipo)}</div>
          <div style={{ fontFamily: 'Serif', fontWeight: 700, fontSize: tamanhoDoNome(t.nome.length), lineHeight: 1.05, letterSpacing: -2 }}>
            {t.nome}
          </div>
          <div style={{ fontSize: 36, opacity: 0.8, marginTop: 10 }}>
            {`${contagem(citacoes.length, parlamentares)}, palavra por palavra`}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 88px 40px 88px' }}>
          <div style={{ fontSize: 26, opacity: 0.65 }}>O que deputados e senadores disseram, com fonte oficial</div>
          <Marca altura={60} fundo={PAPEL} />
        </div>
      </div>
    ),
    { ...size, fonts: lista },
  );
}
