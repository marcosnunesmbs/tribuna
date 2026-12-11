import { ImageResponse } from 'next/og';
import { CORES_CLARO, Simbolo } from '@/app/componentes/Simbolo';
import { PAPEL } from '@/lib/og';

// Ícones do app instalado (PWA), citados em app/manifest.ts e gerados no build.
//   /icones/192.png, /icones/512.png: símbolo grande, como o apple-icon
//   /icones/maskable-512.png: símbolo menor, dentro da zona segura (círculo de 80%) que o Android recorta
const ARQUIVOS = {
  '192.png': { lado: 192, escala: 0.77 },
  '512.png': { lado: 512, escala: 0.77 },
  'maskable-512.png': { lado: 512, escala: 0.56 },
} as const;

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(ARQUIVOS).map((arquivo) => ({ arquivo }));
}

export async function GET(_: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  const a = ARQUIVOS[(await params).arquivo as keyof typeof ARQUIVOS];
  if (!a) return new Response('Não encontrado', { status: 404 });
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: PAPEL }}>
        <Simbolo cores={{ ...CORES_CLARO, fundo: PAPEL }} altura={Math.round(a.lado * a.escala)} />
      </div>
    ),
    { width: a.lado, height: a.lado },
  );
}
