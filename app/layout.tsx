import type { Metadata, Viewport } from 'next';
import { Source_Sans_3, Source_Serif_4 } from 'next/font/google';
import { DESCRICAO_SITE, NOME_SITE, OG_BASE, URL_SITE } from '@/lib/site';
import { Suspense } from 'react';
import { ColunaDireita } from './componentes/ColunaDireita';
import { ColunaDireitaEsqueleto } from './componentes/Esqueletos';
import { Moldura } from './componentes/Moldura';
import { RegistrarSW } from './componentes/RegistrarSW';
import { SCRIPT_TEMA } from './componentes/SeletorTema';
import './globals.css';

// Baixadas no build e servidas pelo próprio site: o visitante não faz pedido ao Google.
const texto = Source_Sans_3({ subsets: ['latin'], variable: '--fonte-texto', display: 'swap' });
const citacao = Source_Serif_4({ subsets: ['latin'], variable: '--fonte-citacao', display: 'swap' });

// Tudo é montado a cada pedido, inclusive a página 404 (a coluna da direita consulta o banco). Sem isto o
// build pré-renderiza o /_not-found e precisa do MySQL, o que quebra o build da imagem Docker.
export const dynamic = 'force-dynamic';

// Meta tags padrão. Ícones e imagem de compartilhamento vêm de app/icon.tsx, app/apple-icon.tsx e
// app/opengraph-image.tsx; a página de cada citação tem a sua (app/citacao/[id]/opengraph-image.tsx).
export const metadata: Metadata = {
  metadataBase: new URL(URL_SITE),
  title: { default: `${NOME_SITE}: falas do Congresso com fonte oficial`, template: `%s · ${NOME_SITE}` },
  description: DESCRICAO_SITE,
  applicationName: NOME_SITE,
  openGraph: { ...OG_BASE, type: 'website', title: NOME_SITE, description: DESCRICAO_SITE },
  twitter: { card: 'summary_large_image', title: NOME_SITE, description: DESCRICAO_SITE },
  formatDetection: { telephone: false },
  // App instalado no iPhone (Adicionar à Tela de Início). O manifesto está em app/manifest.ts.
  appleWebApp: { capable: true, title: NOME_SITE, statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#15202b' },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    // O script do <head> pode pôr data-theme antes de o React hidratar.
    <html lang="pt-BR" className={`${texto.variable} ${citacao.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body
        className="min-h-screen bg-base-200 font-sans text-base-content antialiased max-md:has-[#nav-admin-movel]:pb-16 max-md:has-[#nav-publica-movel]:pb-16"
        suppressHydrationWarning
      >
        {/* A coluna da direita chega em separado: não segura a página enquanto conta os temas em alta. */}
        <Moldura direita={<Suspense fallback={<ColunaDireitaEsqueleto />}><ColunaDireita /></Suspense>}>{children}</Moldura>
        <RegistrarSW />
      </body>
    </html>
  );
}
