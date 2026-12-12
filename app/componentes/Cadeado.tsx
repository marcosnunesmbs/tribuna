import Link from 'next/link';

export const AVISO = 'Projeto independente, sem vínculo com a Câmara ou o Senado.';

// Entrada discreta do painel: só um cadeado apagado, sem texto, fora dos buscadores.
// No computador fica no pé do menu lateral; no celular, só no fim da página Sobre.
export const Cadeado = () => (
  <Link href="/admin/login" prefetch={false} rel="nofollow" aria-label="Painel" title="Painel"
    className="shrink-0 rounded p-1 opacity-40 transition-opacity hover:opacity-100 focus-visible:opacity-100">
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  </Link>
);
