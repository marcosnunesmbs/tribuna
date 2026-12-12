'use client';
// Botão "Compartilhar" de uma citação. Os itens são links comuns para as páginas de compartilhamento
// de cada rede (funcionam sem JavaScript); nenhum script, pixel ou widget de rede social é carregado.
// No celular com compartilhamento nativo, o botão abre a janela do sistema em vez do menu.
import { useEffect, useRef, useState } from 'react';
import type { linksDeCompartilhamento } from '@/lib/compartilhar.mjs';
import { enviarEvento } from './ContarAbertura';

type Links = ReturnType<typeof linksDeCompartilhamento>;
export type Canal = 'wa' | 'tg' | 'x' | 'bs' | 'fb' | 'nt' | 'cp' | 'imagem';

// Conta o clique (anônimo, só a página compartilhada + rede) sem segurar a abertura da rede: sendBeacon não bloqueia.
export type PaginaCompartilhada = 'citacao' | 'votacao' | 'projeto' | 'parlamentar';
export function aoCompartilhar(id: string, canal: Canal, pagina: PaginaCompartilhada = 'citacao') {
  enviarEvento({ evento: 'compartilhamento', pagina, alvo: id, canal });
}

const REDES: { canal: Exclude<Canal, 'nt' | 'cp' | 'imagem'>; nome: string }[] = [
  { canal: 'wa', nome: 'WhatsApp' },
  { canal: 'tg', nome: 'Telegram' },
  { canal: 'x', nome: 'X' },
  { canal: 'bs', nome: 'Bluesky' },
  { canal: 'fb', nome: 'Facebook' },
];

// `pagina`: o que se conta (citação; votação, alvo "{casa}-{id oficial}"; projeto, alvo o slug; parlamentar,
// alvo "{casa}:{id oficial}"). Sem `imagem`, o menu não tem "Baixar imagem". `className` muda o lugar do botão.
export function Compartilhar({ id, links, titulo, imagem, pagina = 'citacao', className = 'ml-auto' }: {
  id: string; links: Links; titulo: string; imagem?: string; pagina?: PaginaCompartilhada; className?: string;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [copiado, setCopiado] = useState(false);

  // Fecha o menu ao clicar fora ou apertar Esc.
  useEffect(() => {
    const fechar = (e: Event) => {
      const d = menu.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener('click', fechar);
    document.addEventListener('keydown', fechar);
    return () => {
      document.removeEventListener('click', fechar);
      document.removeEventListener('keydown', fechar);
    };
  }, []);

  function abrir(e: React.MouseEvent) {
    const nativo = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
    if (!nativo) return; // segue o <details>: abre o menu
    e.preventDefault();
    aoCompartilhar(id, 'nt', pagina);
    navigator.share({ title: titulo, text: links.nativo.text, url: links.nativo.url }).catch(() => {
      // Cancelado pelo visitante ou recusado pelo sistema: nada a fazer.
    });
  }

  async function copiar() {
    aoCompartilhar(id, 'cp', pagina);
    try {
      await navigator.clipboard.writeText(links.copiar);
      setCopiado(true);
      setTimeout(() => {
        setCopiado(false);
        if (menu.current) menu.current.open = false;
      }, 1800);
    } catch {
      window.prompt('Copie o link:', links.copiar);
    }
  }

  return (
    <details ref={menu} className={`dropdown dropdown-end ${className}`}>
      <summary className="btn btn-ghost btn-sm gap-1.5 rounded-full px-3 font-normal text-base-content/60 hover:bg-primary/10 hover:text-primary"
        onClick={abrir}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
        </svg>
        Compartilhar
      </summary>
      <ul className="menu dropdown-content z-10 mt-1 w-52 rounded-box border border-base-300 bg-base-100 p-2 shadow">
        {REDES.map(({ canal, nome }) => (
          <li key={canal}>
            <a href={links[canal]} target="_blank" rel="noopener noreferrer" onClick={() => aoCompartilhar(id, canal, pagina)}>{nome}</a>
          </li>
        ))}
        <li>
          <button type="button" onClick={copiar} aria-live="polite">{copiado ? 'Link copiado ✓' : 'Copiar link'}</button>
        </li>
        {imagem && (
          <li>
            <a href={imagem} download onClick={() => aoCompartilhar(id, 'imagem', pagina)}>Baixar imagem</a>
          </li>
        )}
      </ul>
    </details>
  );
}
