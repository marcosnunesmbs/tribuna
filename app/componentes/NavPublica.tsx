'use client';
import { usePathname } from 'next/navigation';
import { DockMenu, ICONES, MenuVertical, type ItemMenu } from './menu';

const ITENS: ItemMenu[] = [
  { href: '/', rotulo: 'Início', curto: 'Início', icone: ICONES.inicio },
  { href: '/busca', rotulo: 'Busca', curto: 'Busca', icone: ICONES.busca },
  { href: '/projetos', rotulo: 'Projetos', curto: 'Projetos', icone: ICONES.projetos },
  { href: '/parlamentares', rotulo: 'Parlamentares', curto: 'Pessoas', icone: ICONES.parlamentares },
  { href: '/partidos', rotulo: 'Partidos', curto: 'Partidos', icone: ICONES.partidos },
  { href: '/temas', rotulo: 'Temas', curto: 'Temas', icone: ICONES.temas },
];
const SOBRE: ItemMenu = { href: '/sobre', rotulo: 'Sobre', curto: 'Sobre', icone: ICONES.sobre };

// Seção de cada endereço: a lista e as páginas que se abrem a partir dela. UF não acende nada.
export function secaoDe(caminho: string) {
  if (caminho === '/' || caminho.startsWith('/citacao/')) return '/';
  if (caminho === '/busca') return '/busca';
  if (caminho === '/projetos' || caminho.startsWith('/projeto/')) return '/projetos';
  if (caminho === '/parlamentares' || caminho.startsWith('/parlamentar/')) return '/parlamentares';
  if (caminho === '/partidos' || caminho.startsWith('/partido/')) return '/partidos';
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
  return <MenuVertical itens={[...ITENS, SOBRE]} ativa={useSecao()} rotulo="Site" />;
}

// Celular: barra fixa embaixo da tela.
export function DockPublica() {
  const ativa = useSecao();
  return <DockMenu itens={ITENS} ativa={ativa} rotulo="Site" id="nav-publica-movel" />;
}
