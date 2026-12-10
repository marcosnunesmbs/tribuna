import { ImageResponse } from 'next/og';
import { Faixa, Marca, PAPEL, TAMANHO_OG, TINTA, fontes } from '@/lib/og';
import { DESCRICAO_SITE } from '@/lib/site';

// Cartão padrão do site (feed, sobre). A página de cada citação tem o seu.
export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Tribuna: falas de deputados e senadores com link para a fonte oficial';

export default async function Imagem() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <Faixa />
        <div style={{ display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40 }}>
          <Marca altura={190} fundo={PAPEL} />
          <div style={{ fontSize: 36, opacity: 0.8, maxWidth: 900, textAlign: 'center' }}>{DESCRICAO_SITE}</div>
        </div>
        <Faixa />
      </div>
    ),
    { ...size, fonts: await fontes() },
  );
}
