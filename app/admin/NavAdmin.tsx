'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { DockMenu, ICONES, MenuVertical, type ItemMenu } from '@/app/componentes/menu';

const ABAS: ItemMenu[] = [
  { href: '/admin', rotulo: 'Fila', curto: 'Fila', icone: ICONES.fila },
  { href: '/admin/estatisticas', rotulo: 'Estatísticas', curto: 'Números', icone: ICONES.estatisticas },
  { href: '/admin/projetos', rotulo: 'Projetos', curto: 'Projetos', icone: ICONES.projetos },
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

// `pendentes`: citações aguardando decisão (aba "Fila"); `resultados`: resultados de votação pendentes ("Projetos").
type Contagens = { pendentes: number; resultados: number };
function useItens({ pendentes, resultados }: Contagens) {
  const caminho = usePathname();
  const ativa = (href: string) => (href === '/admin' ? caminho === href : caminho.startsWith(href));
  const n: Record<string, number> = { '/admin': pendentes, '/admin/projetos': resultados };
  const itens = ABAS.map((a) => (n[a.href] > 0 ? { ...a, extra: <Contador n={n[a.href]} /> } : a));
  return { itens, ativa };
}

/** Computador: menu na coluna da esquerda, como o do site. */
export function MenuAdmin(c: Contagens) {
  const { itens, ativa } = useItens(c);
  return <MenuVertical itens={itens} ativa={ativa} rotulo="Painel" />;
}

/** Celular: barra fixa embaixo. Sempre montada quando logado, então guarda também o "não contar". */
export function DockAdmin(c: Contagens) {
  const { itens, ativa } = useItens(c);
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
  return <DockMenu itens={itens} ativa={ativa} rotulo="Painel" id="nav-admin-movel" />;
}
