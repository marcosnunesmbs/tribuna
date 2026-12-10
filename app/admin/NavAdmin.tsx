'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { BarraMenu, DockMenu, ICONES, type ItemMenu } from '@/app/componentes/menu';

const ABAS: ItemMenu[] = [
  { href: '/admin/estatisticas', rotulo: 'Estatísticas', curto: 'Números', icone: ICONES.estatisticas },
  { href: '/admin', rotulo: 'Fila', curto: 'Fila', icone: ICONES.fila },
  { href: '/admin/temas', rotulo: 'Temas', curto: 'Temas', icone: ICONES.temas },
  { href: '/admin/parlamentares', rotulo: 'Parlamentares', curto: 'Pessoas', icone: ICONES.parlamentares },
  { href: '/admin/robo', rotulo: 'Robô e IA', curto: 'Robô', icone: ICONES.robo },
  { href: '/admin/configuracoes', rotulo: 'Configurações', curto: 'Ajustes', icone: ICONES.configuracoes },
];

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
  const itens = ABAS.map((a) => (a.href === '/admin' && pendentes > 0 ? { ...a, extra: <Contador n={pendentes} /> } : a));
  return (
    <>
      <BarraMenu itens={itens} ativa={ativa} rotulo="Painel" className="bg-base-100 p-1 shadow-sm" />
      <DockMenu itens={itens} ativa={ativa} rotulo="Painel" id="nav-admin-movel" />
    </>
  );
}
