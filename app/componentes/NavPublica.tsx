'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DockMenu, ICONES, Icone, type ItemMenu } from './menu';

const ITENS: ItemMenu[] = [
  { href: '/', rotulo: 'Início', curto: 'Início', icone: ICONES.inicio },
  { href: '/busca', rotulo: 'Busca', curto: 'Busca', icone: ICONES.busca },
  { href: '/parlamentares', rotulo: 'Parlamentares', curto: 'Pessoas', icone: ICONES.parlamentares },
  { href: '/temas', rotulo: 'Temas', curto: 'Temas', icone: ICONES.temas },
];
const SOBRE: ItemMenu = { href: '/sobre', rotulo: 'Sobre', curto: 'Sobre', icone: ICONES.sobre };

// Seção de cada endereço: a lista e as páginas que se abrem a partir dela. Partido e UF não acendem nada.
export function secaoDe(caminho: string) {
  if (caminho === '/' || caminho.startsWith('/citacao/')) return '/';
  if (caminho === '/busca') return '/busca';
  if (caminho === '/parlamentares' || caminho.startsWith('/parlamentar/')) return '/parlamentares';
  if (caminho === '/temas' || caminho.startsWith('/tema/')) return '/temas';
  if (caminho === '/sobre') return '/sobre';
  return null;
}

function useSecao() {
  const secao = secaoDe(usePathname());
  return (href: string) => href === secao;
}

// Computador: menu na coluna da esquerda, ícone e nome (só o ícone entre md e lg).
export function MenuLateral() {
  const ativa = useSecao();
  return (
    <nav aria-label="Site">
      <ul className="flex flex-col gap-1">
        {[...ITENS, SOBRE].map(({ href, rotulo, icone }) => (
          <li key={href}>
            <Link href={href} aria-current={ativa(href) ? 'page' : undefined} title={rotulo}
              className={`flex items-center gap-4 rounded-full px-3 py-2.5 text-lg transition-colors hover:bg-base-200 max-lg:justify-center ${
                ativa(href) ? 'font-bold text-base-content' : 'text-base-content/80'}`}>
              <span className={ativa(href) ? '[&_svg]:stroke-[2.4]' : ''}><Icone d={icone} /></span>
              <span className="max-lg:sr-only">{rotulo}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Celular: barra fixa embaixo da tela.
export function DockPublica() {
  const ativa = useSecao();
  return <DockMenu itens={ITENS} ativa={ativa} rotulo="Site" id="nav-publica-movel" />;
}
