'use client';
// Faixa de novidades do feed: uma rodinha por parlamentar com citação publicada de fala dos últimos
// `stories_dias` dias (configuração do painel; pela data da fala) que este navegador ainda não viu. Sem novidade, vira "Você está em dia · Rever".
// Só aparece depois de montar no navegador (o servidor não sabe o que foi visto).
import { useCallback, useMemo, useRef, useState } from 'react';
import { agrupar, separar } from '@/lib/vistos.mjs';
import { Avatar } from '../Avatar';
import { RolagemLateral } from '../RolagemLateral';
import { useVistos } from '../vistos';
import { type Grupo, Leitor } from './Leitor';
import type { Story } from './tipos';

// "Rever": as já vistas, da publicação mais recente para a mais antiga, juntando falas seguidas
// do mesmo parlamentar numa sequência (barras de progresso por pessoa).
function emSequencia(vistas: Story[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const s of vistas) {
    const chave = `${s.casa}:${s.parlamentarId}`;
    const ultimo = grupos.at(-1);
    if (ultimo?.chave === chave) ultimo.itens.push(s);
    else grupos.push({ chave, parlamentar: s.parlamentar, itens: [s] });
  }
  return grupos;
}

const primeiroNome = (nome: string) => nome.split(' ').filter((p) => !/^(prof|dr|dra|pr|cel)\.?$/i.test(p))[0] ?? nome;

// `dias`: a mesma janela usada no servidor (configuração `stories_dias`), para o navegador não cortar diferente.
export function Novidades({ stories, dias }: { stories: Story[]; dias: number }) {
  const vistos = useVistos();
  // O leitor recebe uma foto da sequência ao abrir: marcar como vista durante a leitura não pode
  // tirar a rodinha de baixo do leitor.
  const [aberto, setAberto] = useState<{ grupos: Grupo[]; inicio: number; rever: boolean } | null>(null);
  const origem = useRef<HTMLElement | null>(null);

  const { grupos, vistas } = useMemo(() => {
    if (!vistos) return { grupos: [], vistas: [] };
    const s = separar(stories, vistos, Date.now(), dias);
    return { grupos: agrupar(s.novas), vistas: s.vistas };
  }, [stories, vistos, dias]);

  const fechar = useCallback(() => {
    setAberto(null);
    // Foco volta a quem abriu (a rodinha pode ter sumido: aí vai para a faixa).
    requestAnimationFrame(() => {
      const el = origem.current;
      (el?.isConnected ? el : document.getElementById('novidades'))?.focus();
    });
  }, []);

  if (!vistos || stories.length === 0) return null;

  const abrir = (e: React.MouseEvent<HTMLElement>, g: Grupo[], inicio: number, rever = false) => {
    origem.current = e.currentTarget;
    setAberto({ grupos: g, inicio, rever });
  };

  return (
    <section id="novidades" tabIndex={-1} aria-label="Novidades" className="outline-none">
      {grupos.length > 0 ? (
        <RolagemLateral como="ul" externa="-mx-4" className="flex gap-3 px-4 pb-1 pt-1">
          {grupos.map((g, i) => (
            <li key={g.chave} className="shrink-0">
              <button
                type="button"
                onClick={(e) => abrir(e, grupos.map((x) => ({ chave: x.chave, parlamentar: x.parlamentar, itens: x.itens })), i)}
                className="flex w-18 flex-col items-center gap-1 rounded-box p-1 text-xs focus-visible:outline-2 focus-visible:outline-primary"
                aria-label={`${g.parlamentar}: ${g.itens.length} ${g.itens.length === 1 ? 'fala nova' : 'falas novas'}`}
              >
                <span className={`relative rounded-full p-0.5 ${g.casa === 'camara' ? 'bg-primary' : 'bg-secondary'}`}>
                  <span className="block rounded-full bg-base-100 p-0.5">
                    <Avatar casa={g.casa} id={g.parlamentarId} nome={g.parlamentar} tamanho={56} />
                  </span>
                  <span className="badge badge-xs absolute -bottom-1 -right-1 border-base-100 bg-base-content font-semibold text-base-100 tabular-nums">
                    {g.itens.length}
                  </span>
                </span>
                <span className="w-full truncate text-center">{primeiroNome(g.parlamentar)}</span>
              </button>
            </li>
          ))}
        </RolagemLateral>
      ) : (
        <p className="flex items-center gap-2 text-sm text-base-content/70">
          <svg viewBox="0 0 24 24" className="size-4 text-primary" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5L20 7" />
          </svg>
          Você está em dia.
          {vistas.length > 0 && (
            <button type="button" className="link link-primary" onClick={(e) => abrir(e, emSequencia(vistas), 0, true)}>
              Rever
            </button>
          )}
        </p>
      )}
      {aberto && <Leitor grupos={aberto.grupos} inicio={aberto.inicio} marcar={!aberto.rever} aoFechar={fechar} />}
    </section>
  );
}
