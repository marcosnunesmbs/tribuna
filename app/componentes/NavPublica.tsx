'use client';
import { usePathname } from 'next/navigation';
import { BarraMenu, DockMenu, ICONES, type ItemMenu } from './menu';

const ITENS: ItemMenu[] = [
  { href: '/', rotulo: 'Início', curto: 'Início', icone: ICONES.inicio },
  { href: '/busca', rotulo: 'Busca', curto: 'Busca', icone: ICONES.busca },
  { href: '/parlamentares', rotulo: 'Parlamentares', curto: 'Pessoas', icone: ICONES.parlamentares },
  { href: '/temas', rotulo: 'Temas', curto: 'Temas', icone: ICONES.temas },
];

// Seção de cada endereço: a lista e as páginas que se abrem a partir dela. Partido e UF não acendem nada.
export function secaoDe(caminho: string) {
  if (caminho === '/' || caminho.startsWith('/citacao/')) return '/';
  if (caminho === '/busca') return '/busca';
  if (caminho === '/parlamentares' || caminho.startsWith('/parlamentar/')) return '/parlamentares';
  if (caminho === '/temas' || caminho.startsWith('/tema/')) return '/temas';
  return null;
}

// Menu do site. No painel some: lá o menu é o do admin.
export function NavPublica() {
  const caminho = usePathname();
  if (caminho.startsWith('/admin')) return null;
  const secao = secaoDe(caminho);
  const ativa = (href: string) => href === secao;
  return (
    <>
      <BarraMenu itens={ITENS} ativa={ativa} rotulo="Site" className="p-0" />
      <DockMenu itens={ITENS} ativa={ativa} rotulo="Site" id="nav-publica-movel" />
    </>
  );
}
