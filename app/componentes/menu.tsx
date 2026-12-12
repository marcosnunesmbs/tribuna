// Peças comuns dos menus do site e do painel: no computador, menu na coluna da esquerda;
// no celular, barra fixa embaixo (`dock`), ao alcance do polegar.
import Link from 'next/link';
import type { ReactNode } from 'react';

// Ícones de traço simples, na cor do texto.
export const ICONES = {
  inicio: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h5v-6h4v6h5V10" /></>,
  sobre: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  busca: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  estatisticas: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  fila: <><path d="M4 6h16M4 12h16M4 18h10" /><circle cx="19" cy="18" r="2" /></>,
  partidos: <><path d="M5 21V4" /><path d="M5 4h12l-2.5 4L17 12H5" /></>,
  temas: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  parlamentares: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.5 4 2.8 4 6" /></>,
  configuracoes: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" /></>,
  // Documento com marca de votação: projetos de lei.
  projetos: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13l2 2 4-4" /></>,
  robo: <><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 8V4M9 14h.01M15 14h.01" /></>,
};

export type ItemMenu = {
  href: string;
  rotulo: string; // barra do computador e nome acessível
  curto: string; // rótulo da dock
  icone: ReactNode;
  extra?: ReactNode; // ex.: contador da fila
};

export const Icone = ({ d }: { d: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

/** Menu da coluna da esquerda (computador): ícone e nome; entre md e lg, só o ícone. */
export function MenuVertical({ itens, ativa, rotulo }: {
  itens: ItemMenu[]; ativa: (href: string) => boolean; rotulo: string;
}) {
  return (
    <nav aria-label={rotulo}>
      <ul className="flex flex-col gap-1">
        {itens.map(({ href, rotulo: r, icone, extra }) => (
          <li key={href}>
            <Link href={href} aria-current={ativa(href) ? 'page' : undefined} title={r}
              className={`flex items-center gap-4 rounded-full px-3 py-2.5 text-lg transition-colors hover:bg-base-200 max-lg:justify-center ${
                ativa(href) ? 'font-bold text-base-content' : 'text-base-content/80'}`}>
              <span className={`relative ${ativa(href) ? '[&_svg]:stroke-[2.4]' : ''}`}>
                <Icone d={icone} />
                {extra && <span className="absolute -right-3 -top-2 lg:hidden">{extra}</span>}
              </span>
              <span className="max-lg:sr-only">{r}</span>
              {extra && <span className="ml-auto max-lg:hidden">{extra}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Barra fixa embaixo (só abaixo de md). O `id` deixa o `body` reservar espaço para ela. */
export function DockMenu({ itens, ativa, rotulo, id }: {
  itens: ItemMenu[]; ativa: (href: string) => boolean; rotulo: string; id: string;
}) {
  return (
    <nav id={id} aria-label={rotulo} className="dock dock-sm z-40 border-t border-base-300 bg-base-100 md:hidden">
      {itens.map(({ href, curto, rotulo: r, icone, extra }) => (
        <Link key={href} href={href} aria-current={ativa(href) ? 'page' : undefined} aria-label={r}
          className={ativa(href) ? 'dock-active text-primary' : 'text-base-content/70'}>
          <span className="relative">
            <Icone d={icone} />
            {extra && <span className="absolute -right-3 -top-2">{extra}</span>}
          </span>
          <span className="dock-label">{curto}</span>
        </Link>
      ))}
    </nav>
  );
}
