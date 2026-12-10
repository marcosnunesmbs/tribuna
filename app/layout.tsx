import type { Metadata, Viewport } from 'next';
import { Source_Sans_3, Source_Serif_4 } from 'next/font/google';
import Link from 'next/link';
import { DESCRICAO_SITE, NOME_SITE, OG_BASE, URL_SITE } from '@/lib/site';
import { SCRIPT_TEMA, SeletorTema } from './componentes/SeletorTema';
import { Simbolo } from './componentes/Simbolo';
import { NavPublica } from './componentes/NavPublica';
import './globals.css';

// Baixadas no build e servidas pelo próprio site: o visitante não faz pedido ao Google.
const texto = Source_Sans_3({ subsets: ['latin'], variable: '--fonte-texto', display: 'swap' });
const citacao = Source_Serif_4({ subsets: ['latin'], variable: '--fonte-citacao', display: 'swap' });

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
        {/* Faixa com as cores das duas Casas. */}
        <div className="flex h-1" aria-hidden="true">
          <div className="flex-1 bg-primary" />
          <div className="flex-1 bg-secondary" />
        </div>
        <header className="border-b border-base-300 bg-base-100">
          <nav className="navbar mx-auto max-w-3xl px-4">
            <div className="flex-1">
              <Link href="/" className="flex items-center gap-2 font-serif text-2xl font-bold tracking-tight" aria-label="Tribuna, página inicial">
                <Simbolo altura={34} />
                Tribuna
              </Link>
            </div>
            <NavPublica />
            <div className="flex items-center gap-1">
              <Link href="/sobre" className="btn btn-ghost btn-sm">Sobre</Link>
              <SeletorTema />
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto flex max-w-3xl items-start justify-between gap-4 px-4 pb-8 text-sm text-base-content/60">
          <span>Projeto independente, sem vínculo com a Câmara ou o Senado.</span>
          {/* Entrada discreta do painel: só um cadeado apagado, sem texto, fora dos buscadores. */}
          <Link href="/admin/login" prefetch={false} rel="nofollow" aria-label="Painel" title="Painel"
            className="shrink-0 rounded p-1 opacity-40 transition-opacity hover:opacity-100 focus-visible:opacity-100">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </Link>
        </footer>
      </body>
    </html>
  );
}
