'use client';
import { useEffect, useState } from 'react';

// Botão redondo que volta ao topo. Aparece depois de rolar uma tela e meia; fica no canto de baixo da
// coluna de conteúdo (acima da barra do celular). Com movimento reduzido, pula sem animar.
export function SubirTopo() {
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const ver = () => setVisivel(window.scrollY > window.innerHeight * 1.5);
    ver();
    window.addEventListener('scroll', ver, { passive: true });
    return () => window.removeEventListener('scroll', ver);
  }, []);
  const subir = () => {
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduzido ? 'auto' : 'smooth' });
  };
  return (
    // Fica grudado no fim da área visível da coluna: `sticky` com altura zero no fim do conteúdo.
    <div className="pointer-events-none sticky bottom-20 z-30 h-0 md:bottom-6">
      <button type="button" onClick={subir} aria-label="Voltar ao topo" tabIndex={visivel ? 0 : -1} aria-hidden={!visivel}
        className={`btn btn-circle absolute bottom-0 left-4 border-base-300 bg-base-100 text-primary shadow-md transition-opacity ${
          visivel ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
      </button>
    </div>
  );
}
