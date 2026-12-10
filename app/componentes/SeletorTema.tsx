'use client';
// Escolha de tema do visitante. Fica só no navegador (localStorage); nada vai para o servidor.
import { useSyncExternalStore } from 'react';

export const CHAVE_TEMA = 'tribuna-tema';
type Escolha = 'automatico' | 'claro' | 'escuro';

// Roda no <head> antes da pintura, para a página não piscar no tema errado.
export const SCRIPT_TEMA = `(function(){try{var t=localStorage.getItem("${CHAVE_TEMA}");if(t==="claro"||t==="escuro")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

const EVENTO = 'tribuna-tema';

function ler(): Escolha {
  try {
    const t = localStorage.getItem(CHAVE_TEMA);
    return t === 'claro' || t === 'escuro' ? t : 'automatico';
  } catch {
    return 'automatico';
  }
}

function aplicar(escolha: Escolha) {
  const html = document.documentElement;
  try {
    if (escolha === 'automatico') localStorage.removeItem(CHAVE_TEMA);
    else localStorage.setItem(CHAVE_TEMA, escolha);
  } catch {
    // Sem localStorage (aba anônima restrita): vale só nesta página.
  }
  if (escolha === 'automatico') html.removeAttribute('data-theme');
  else html.setAttribute('data-theme', escolha);
  window.dispatchEvent(new Event(EVENTO));
}

function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener('storage', avisar); // outra aba mudou
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener('storage', avisar);
  };
}

const Sol = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const Lua = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);
const Tela = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);

const OPCOES: { valor: Escolha; rotulo: string; Icone: () => React.JSX.Element }[] = [
  { valor: 'automatico', rotulo: 'Automático', Icone: Tela },
  { valor: 'claro', rotulo: 'Claro', Icone: Sol },
  { valor: 'escuro', rotulo: 'Escuro', Icone: Lua },
];

// `paraCima`: abre o menu acima do botão (no pé do menu lateral, onde não há espaço embaixo).
export function SeletorTema({ paraCima = false }: { paraCima?: boolean }) {
  // No servidor não se sabe a escolha: começa em "automático" e corrige ao hidratar.
  const atual = useSyncExternalStore(assinar, ler, () => 'automatico' as Escolha);
  const { Icone } = OPCOES.find((o) => o.valor === atual)!;

  return (
    <div className={`dropdown ${paraCima ? 'dropdown-top' : 'dropdown-end'}`}>
      <div tabIndex={0} role="button" className="btn btn-ghost btn-sm btn-square" aria-label="Escolher tema" title="Tema">
        <Icone />
      </div>
      <ul tabIndex={-1} className={`dropdown-content menu bg-base-100 rounded-box border border-base-300 z-40 w-40 p-2 shadow ${paraCima ? 'mb-2' : 'mt-2'}`}>
        {OPCOES.map(({ valor, rotulo, Icone: I }) => (
          <li key={valor}>
            <button
              type="button"
              className={atual === valor ? 'menu-active' : ''}
              aria-pressed={atual === valor}
              onClick={(e) => {
                aplicar(valor);
                (e.currentTarget as HTMLElement).blur(); // fecha o menu
              }}
            >
              <I /> {rotulo}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
