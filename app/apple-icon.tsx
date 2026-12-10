import { ImageResponse } from 'next/og';
import { CORES_CLARO, Simbolo } from './componentes/Simbolo';
import { PAPEL } from '@/lib/og';

// Ícone da tela inicial (iOS/Android): o sistema não aceita transparência, então vai com fundo.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function IconeApple() {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: PAPEL }}>
        <Simbolo cores={{ ...CORES_CLARO, fundo: PAPEL }} altura={138} />
      </div>
    ),
    size,
  );
}
