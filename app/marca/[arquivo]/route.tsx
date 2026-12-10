import { ImageResponse } from 'next/og';
import { CORES_CLARO, CORES_ESCURO, Simbolo } from '@/app/componentes/Simbolo';
import { Marca, NOITE, PAPEL, fontes } from '@/lib/og';

// Arquivos da marca para perfis em redes sociais, gerados no build:
//   /marca/avatar.png, /marca/avatar-escuro.png (1000x1000, cabe no recorte redondo)
//   /marca/logo.png, /marca/logo-escuro.png     (1600x500, símbolo + nome)
const ARQUIVOS = {
  'avatar.png': { largura: 1000, altura: 1000, escuro: false, avatar: true },
  'avatar-escuro.png': { largura: 1000, altura: 1000, escuro: true, avatar: true },
  'logo.png': { largura: 1600, altura: 500, escuro: false, avatar: false },
  'logo-escuro.png': { largura: 1600, altura: 500, escuro: true, avatar: false },
} as const;

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(ARQUIVOS).map((arquivo) => ({ arquivo }));
}

export async function GET(_: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  const a = ARQUIVOS[(await params).arquivo as keyof typeof ARQUIVOS];
  if (!a) return new Response('Não encontrado', { status: 404 });
  const fundo = a.escuro ? NOITE : PAPEL;
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: fundo }}>
        {a.avatar
          ? <Simbolo cores={{ ...(a.escuro ? CORES_ESCURO : CORES_CLARO), fundo }} altura={680} />
          : <Marca altura={300} escuro={a.escuro} fundo={fundo} />}
      </div>
    ),
    { width: a.largura, height: a.altura, fonts: await fontes() },
  );
}
