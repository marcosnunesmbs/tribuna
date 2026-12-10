'use client';
// Mostra o resultado de uma ação do painel. A ação redireciona com ?aviso=<código>;
// aqui o código vira mensagem, e o parâmetro sai da URL para não reaparecer ao recarregar.
import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AVISOS, type CodigoAviso } from '@/lib/avisos';

const DURACAO = 4500;

export function Toast() {
  const params = useSearchParams();
  const caminho = usePathname();
  const codigo = params.get('aviso') as CodigoAviso | null;
  const [visivel, setVisivel] = useState<{ codigo: CodigoAviso; chave: number } | null>(null);

  useEffect(() => {
    if (!codigo || !(codigo in AVISOS)) return;
    setVisivel({ codigo, chave: Date.now() });
    const resto = new URLSearchParams(params);
    resto.delete('aviso');
    const limpa = resto.size ? `${caminho}?${resto}` : caminho;
    window.history.replaceState(null, '', limpa);
  }, [codigo, params, caminho]);

  useEffect(() => {
    if (!visivel) return;
    const t = setTimeout(() => setVisivel(null), DURACAO);
    return () => clearTimeout(t);
  }, [visivel]);

  if (!visivel) return null;
  const { texto, tipo } = AVISOS[visivel.codigo];
  return (
    <div className="toast toast-top toast-end z-50" role="status" aria-live="polite" key={visivel.chave}>
      <div className={`alert ${tipo === 'sucesso' ? 'alert-success' : tipo === 'erro' ? 'alert-error' : 'alert-info'} shadow-lg`}>
        <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          {tipo === 'sucesso' ? <path d="M5 12l5 5L20 7" /> : tipo === 'erro' ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M12 8h.01M11 12h1v5h1" />}
        </svg>
        <span>{texto}</span>
        <button type="button" className="btn btn-ghost btn-xs btn-circle" aria-label="Fechar aviso" onClick={() => setVisivel(null)}>
          ✕
        </button>
      </div>
    </div>
  );
}
