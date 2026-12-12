'use client';
// Faixa com rolagem lateral (stories, abas de tema do perfil). Quando há mais conteúdo para um lado,
// um degradê na borda avisa; com mouse (ponteiro fino) aparece também uma seta pequena para rolar.
// No toque, só o degradê: o dedo já arrasta. Ao montar, traz para a vista o item com aria-current.
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

type Props = {
  como?: 'div' | 'ul' | 'nav';
  /** Classes do elemento que rola (flex, gap, padding...). `overflow-x-auto` já vem. */
  className?: string;
  /** Classes do invólucro (margens negativas etc.). */
  externa?: string;
  'aria-label'?: string;
  children: ReactNode;
};

export function RolagemLateral({ como: Elemento = 'div', className = '', externa = '', children, ...aria }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [lados, setLados] = useState({ esquerda: false, direita: false });

  const medir = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const esquerda = el.scrollLeft > 2;
    const direita = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setLados((a) => (a.esquerda === esquerda && a.direita === direita ? a : { esquerda, direita }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Item ativo fora da vista: rola só a faixa (scrollIntoView mexeria na página inteira).
    const ativo = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (ativo && ativo.offsetLeft + ativo.offsetWidth > el.clientWidth) {
      el.scrollLeft = ativo.offsetLeft - el.clientWidth / 2 + ativo.offsetWidth / 2;
    }
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    for (const filho of el.children) obs.observe(filho);
    return () => obs.disconnect();
  }, [medir, children]);

  const rolar = (sentido: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: sentido * el.clientWidth * 0.8, behavior: reduzido ? 'auto' : 'smooth' });
  };

  return (
    <div className={`relative ${externa}`}>
      <Elemento
        ref={ref as never}
        onScroll={medir}
        className={`overflow-x-auto [scrollbar-width:none] ${className}`}
        {...aria}
      >
        {children}
      </Elemento>
      <Borda lado="esquerda" visivel={lados.esquerda} aoClicar={() => rolar(-1)} />
      <Borda lado="direita" visivel={lados.direita} aoClicar={() => rolar(1)} />
    </div>
  );
}

function Borda({ lado, visivel, aoClicar }: { lado: 'esquerda' | 'direita'; visivel: boolean; aoClicar: () => void }) {
  const esq = lado === 'esquerda';
  return (
    <div
      className={`pointer-events-none absolute inset-y-0 flex w-12 items-center transition-opacity duration-200 ${
        esq ? 'left-0 justify-start bg-linear-to-r pl-1' : 'right-0 justify-end bg-linear-to-l pr-1'
      } from-base-100 via-base-100/70 to-transparent ${visivel ? 'opacity-100' : 'opacity-0'}`}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={aoClicar}
        aria-label={esq ? 'Rolar para a esquerda' : 'Rolar para a direita'}
        className={`btn btn-circle btn-xs hidden border-base-300 bg-base-100 shadow-sm pointer-fine:flex ${
          visivel ? 'pointer-events-auto' : ''}`}
      >
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={esq ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
        </svg>
      </button>
    </div>
  );
}
