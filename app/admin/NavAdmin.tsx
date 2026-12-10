'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// Ícones de traço simples, na cor do texto.
const ICONES = {
  estatisticas: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  fila: <><path d="M4 6h16M4 12h16M4 18h10" /><circle cx="19" cy="18" r="2" /></>,
  temas: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  parlamentares: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.5 4 2.8 4 6" /></>,
  robo: <><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 8V4M9 14h.01M15 14h.01" /></>,
};

const ABAS = [
  { href: '/admin/estatisticas', rotulo: 'Estatísticas', curto: 'Números', icone: ICONES.estatisticas },
  { href: '/admin', rotulo: 'Fila', curto: 'Fila', icone: ICONES.fila },
  { href: '/admin/temas', rotulo: 'Temas', curto: 'Temas', icone: ICONES.temas },
  { href: '/admin/parlamentares', rotulo: 'Parlamentares', curto: 'Pessoas', icone: ICONES.parlamentares },
  { href: '/admin/robo', rotulo: 'Robô e IA', curto: 'Robô', icone: ICONES.robo },
];

const Icone = ({ d }: { d: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

const Contador = ({ n }: { n: number }) => (
  <span className="badge badge-warning badge-xs tabular-nums" aria-label={`${n} aguardando decisão`}>
    {n > 99 ? '99+' : n}
  </span>
);

// `pendentes`: citações aguardando decisão, mostradas na aba "Fila".
// No computador, barra no topo; no celular, barra fixa embaixo (ao alcance do polegar).
export function NavAdmin({ pendentes }: { pendentes: number }) {
  const caminho = usePathname();
  // Uma vez por sessão do navegador: garante que este navegador de admin não entra nas estatísticas.
  useEffect(() => {
    try {
      if (sessionStorage.getItem('tribuna:nao-contar')) return;
      sessionStorage.setItem('tribuna:nao-contar', '1');
    } catch {
      // Sem sessionStorage: pede de novo a cada página, sem problema.
    }
    void fetch('/admin/nao-contar', { method: 'POST' }).catch(() => {});
  }, []);
  const ativa = (href: string) => (href === '/admin' ? caminho === href : caminho.startsWith(href));
  return (
    <>
      <nav aria-label="Painel" className="hidden md:block">
        <ul className="menu menu-horizontal menu-sm gap-1 rounded-box bg-base-100 p-1 shadow-sm">
          {ABAS.map(({ href, rotulo, icone }) => (
            <li key={href}>
              <Link href={href} aria-current={ativa(href) ? 'page' : undefined}
                className={ativa(href) ? 'menu-active' : ''}>
                <Icone d={icone} />
                {rotulo}
                {href === '/admin' && pendentes > 0 && <Contador n={pendentes} />}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav id="nav-admin-movel" aria-label="Painel" className="dock dock-sm z-40 border-t border-base-300 bg-base-100 md:hidden">
        {ABAS.map(({ href, curto, rotulo, icone }) => (
          <Link key={href} href={href} aria-current={ativa(href) ? 'page' : undefined} aria-label={rotulo}
            className={ativa(href) ? 'dock-active text-primary' : 'text-base-content/70'}>
            <span className="relative">
              <Icone d={icone} />
              {href === '/admin' && pendentes > 0 && (
                <span className="absolute -right-3 -top-2"><Contador n={pendentes} /></span>
              )}
            </span>
            <span className="dock-label">{curto}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
