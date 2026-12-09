import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Tribuna', template: '%s · Tribuna' },
  description: 'Falas de deputados e senadores, com link para a fonte oficial.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header>
          <Link href="/" className="marca">Tribuna</Link>
          <Link href="/sobre">Sobre</Link>
        </header>
        <main>{children}</main>
        <footer>Projeto independente, sem vínculo com a Câmara ou o Senado.</footer>
      </body>
    </html>
  );
}
