import { ImageResponse } from 'next/og';
import { CORES_CLARO, SimboloCompacto } from './componentes/Simbolo';

// Favicon: versão compacta do símbolo (o púlpito inteiro some a 16 px), fundo transparente.
export const size = { width: 64, height: 64 };
export const contentType = 'image/png';

export default function Icone() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <SimboloCompacto cores={CORES_CLARO} lado={64} />
      </div>
    ),
    size,
  );
}
