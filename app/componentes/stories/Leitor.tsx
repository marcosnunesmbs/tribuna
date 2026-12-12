'use client';
// Leitor de stories: uma citação por vez, em tela cheia, numa janela modal (<dialog>), que prende o
// foco, fecha com Esc e fica acima de tudo. Toque no terço esquerdo volta, no resto avança, segurar
// pausa, arrastar para baixo fecha. Com movimento reduzido, não avança sozinho.
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { urlTema } from '@/lib/site';
import { SEGUNDOS_PARA_VISTO, duracaoStory } from '@/lib/vistos.mjs';
import { Avatar } from '../Avatar';
import { Compartilhar } from '../Compartilhar';
import { contarAberturaUmaVez } from '../ContarAbertura';
import { marcarComoVista } from '../vistos';
import type { Story } from './tipos';

export type Grupo = { chave: string; parlamentar: string; itens: Story[] };

const PASSO = 50; // ms entre atualizações da barra
const SEGURAR = 250; // ms para um toque virar "segurar"
const ARRASTE_FECHA = 80; // px para baixo

export function Leitor({ grupos, inicio, aoFechar, marcar = true }: {
  grupos: Grupo[];
  inicio: number;
  aoFechar: (terminou: boolean) => void;
  marcar?: boolean; // false no "Rever": as vistas já estão marcadas
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ g: inicio, i: 0 });
  const [tempo, setTempo] = useState(0); // ms já mostrados da fala atual
  const [segurando, setSegurando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [reduzido, setReduzido] = useState(false);
  const [arraste, setArraste] = useState(0);
  const grupo = grupos[pos.g];
  const story = grupo?.itens[pos.i];
  const duracao = story ? duracaoStory(story.trecho) : 0;
  const parado = segurando || pausado;

  // Fechar: pela interface volta o histórico (o botão voltar do celular faz o mesmo caminho).
  const fechar = useCallback((terminou = false) => {
    if (history.state?.tribunaStories) {
      fimPeloHistorico.current = terminou;
      history.back();
    } else {
      if (location.hash === '#stories') history.replaceState(history.state, '', location.pathname + location.search);
      aoFechar(terminou);
    }
  }, [aoFechar]);
  const fimPeloHistorico = useRef(false);

  useEffect(() => {
    const d = janela.current;
    if (!d) return;
    if (!d.open) d.showModal();
    area.current?.focus({ preventScroll: true });
    // Um passo no histórico: o botão voltar do celular fecha o leitor em vez de sair do site.
    // A marca no estado diz que o passo é nosso (um #stories que veio no endereço não é).
    if (!history.state?.tribunaStories) history.pushState({ ...history.state, tribunaStories: true }, '', '#stories');
    const aoVoltar = () => aoFechar(fimPeloHistorico.current);
    window.addEventListener('popstate', aoVoltar);
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const ajustar = () => setReduzido(mq.matches);
    ajustar();
    mq.addEventListener('change', ajustar);
    return () => {
      window.removeEventListener('popstate', aoVoltar);
      mq.removeEventListener('change', ajustar);
      if (d.open) d.close();
    };
  }, [aoFechar]);

  // Posição atual também num ref: avançar e voltar decidem fora do setState (sem efeito colateral
  // dentro da função de atualização, que o React pode chamar duas vezes).
  const atual = useRef(pos);
  atual.current = pos;
  const fechando = useRef(false);

  const avancar = useCallback(() => {
    const p = atual.current;
    setTempo(0);
    if (p.i + 1 < grupos[p.g].itens.length) setPos({ g: p.g, i: p.i + 1 });
    else if (p.g + 1 < grupos.length) setPos({ g: p.g + 1, i: 0 });
    else if (!fechando.current) {
      fechando.current = true;
      fechar(true);
    }
  }, [grupos, fechar]);

  const voltar = useCallback(() => {
    const p = atual.current;
    setTempo(0);
    if (p.i > 0) setPos({ g: p.g, i: p.i - 1 });
    else if (p.g > 0) setPos({ g: p.g - 1, i: grupos[p.g - 1].itens.length - 1 });
  }, [grupos]);

  // Relógio da fala: conta só sem pausa. Enche a barra, marca vista e conta a abertura aos 2 s, avança no fim.
  useEffect(() => {
    if (!story || parado) return;
    const t = setInterval(() => setTempo((v) => v + PASSO), PASSO);
    return () => clearInterval(t);
  }, [story, parado]);

  // Com 2 s na tela: marca como vista e conta a abertura. Passar antes disso não conta.
  const contou = useRef<string | null>(null);
  useEffect(() => {
    if (!story || tempo < SEGUNDOS_PARA_VISTO * 1000 || contou.current === story.id) return;
    contou.current = story.id;
    if (marcar) marcarComoVista(story.id);
    contarAberturaUmaVez('citacao', story.id, 'stories');
  }, [story, tempo, marcar]);

  useEffect(() => {
    if (!reduzido && duracao && tempo >= duracao) avancar();
  }, [tempo, duracao, reduzido, avancar]);

  // Gestos. Botões e links ficam fora desta área.
  const toque = useRef<{ x: number; y: number; t: ReturnType<typeof setTimeout>; segurou: boolean } | null>(null);
  const aoPressionar = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const t = setTimeout(() => {
      if (toque.current) toque.current.segurou = true;
      setSegurando(true);
    }, SEGURAR);
    toque.current = { x: e.clientX, y: e.clientY, t, segurou: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const aoMover = (e: React.PointerEvent) => {
    if (!toque.current) return;
    const dy = e.clientY - toque.current.y;
    if (dy > 10) {
      clearTimeout(toque.current.t);
      setArraste(dy);
    }
  };
  const aoSoltar = (e: React.PointerEvent) => {
    const t = toque.current;
    toque.current = null;
    if (!t) return;
    clearTimeout(t.t);
    setSegurando(false);
    const dy = e.clientY - t.y;
    setArraste(0);
    if (dy > ARRASTE_FECHA) return fechar();
    if (t.segurou || Math.abs(dy) > 10) return;
    const area = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (e.clientX - area.left < area.width / 3) voltar();
    else avancar();
  };
  const aoCancelar = () => {
    if (toque.current) clearTimeout(toque.current.t);
    toque.current = null;
    setSegurando(false);
    setArraste(0);
  };

  const aoTeclar = (e: React.KeyboardEvent) => {
    // Espaço num link ou botão aciona o próprio link ou botão; as setas valem em qualquer lugar.
    const emControle = e.target instanceof HTMLElement && !!e.target.closest('a, button, summary, details');
    if (e.key === 'ArrowRight') { e.preventDefault(); avancar(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); voltar(); }
    else if (e.key === ' ' && !emControle) { e.preventDefault(); setPausado((p) => !p); }
  };

  if (!grupo || !story) return null;
  // Classes completas (o Tailwind só gera o que aparece escrito por inteiro no código).
  const cor = story.casa === 'camara'
    ? { fundo: 'bg-primary', texto: 'text-primary', borda: 'border-primary' }
    : { fundo: 'bg-secondary', texto: 'text-secondary', borda: 'border-secondary' };

  return (
    <dialog
      ref={janela}
      aria-label={`Novidades: ${grupo.parlamentar}`}
      onCancel={(e) => { e.preventDefault(); fechar(); }}
      onKeyDown={aoTeclar}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-black/85 sm:py-[3dvh]"
    >
      <div
        className="mx-auto flex h-full w-full flex-col bg-base-100 text-base-content sm:max-w-md sm:rounded-box sm:shadow-2xl"
        style={arraste ? { transform: `translateY(${arraste}px)`, opacity: Math.max(0.4, 1 - arraste / 400) } : undefined}
      >
        {/* Uma barra por fala do parlamentar; a atual enche com o tempo. */}
        <div className="flex gap-1 px-3 pt-3" aria-hidden="true">
          {grupo.itens.map((s, i) => (
            <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-base-content/15">
              <div
                className={`h-full rounded-full ${cor.fundo}`}
                style={{
                  width: i < pos.i ? '100%' : i > pos.i ? '0%'
                    : reduzido ? '100%' : `${Math.min(100, (tempo / duracao) * 100)}%`,
                }}
              />
            </div>
          ))}
        </div>

        <header className="flex items-center gap-3 px-4 pt-3">
          <Avatar casa={story.casa} id={story.parlamentarId} nome={story.parlamentar} tamanho={40} />
          <div className="min-w-0 flex-1 text-sm leading-tight">
            <p className="truncate font-semibold">{story.parlamentar} <span className="font-normal text-base-content/60">{story.partido}-{story.uf}</span></p>
            <p className="text-base-content/60">
              <span className={`font-semibold ${cor.texto}`}>{story.casa === 'camara' ? 'Câmara' : 'Senado'}</span> · <time dateTime={story.data}>{story.quando}</time>
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={() => setPausado((p) => !p)}
            aria-label={pausado ? 'Continuar' : 'Pausar'} aria-pressed={pausado}>
            <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
              {pausado ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
            </svg>
          </button>
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={() => fechar()} aria-label="Fechar">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        {/* Área de toque: o trecho inteiro, nunca cortado. */}
        <div
          ref={area}
          tabIndex={-1}
          className="relative flex min-h-0 flex-1 touch-none select-none flex-col justify-center px-6 py-4 outline-none [-webkit-touch-callout:none]"
          onPointerDown={aoPressionar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoCancelar}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Trecho key={story.id} texto={story.trecho} borda={cor.borda} />
          <p className="sr-only" aria-live="polite">
            Fala {pos.i + 1} de {grupo.itens.length} de {story.parlamentar}{parado ? ', pausado' : ''}.
          </p>
        </div>

        <footer className="flex flex-col gap-3 border-t border-base-300 px-4 py-3">
          {(story.temas.length > 0 || story.projetos.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {story.projetos.map((p) => (
                <Link key={p.href} href={p.href} title={p.titulo} className="badge badge-soft badge-neutral badge-sm">{p.nome}</Link>
              ))}
              {story.temas.map((t) => (
                <Link key={t.slug} href={urlTema(t.slug)} className="badge badge-outline badge-sm">{t.nome}</Link>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link href={`/citacao/${story.id}`} className="link link-primary">Ver contexto</Link>
            {story.fonte && (
              <a href={story.fonte.href} target="_blank" rel="noreferrer" className="link link-primary">{story.fonte.rotulo} ↗</a>
            )}
            {story.video && (
              <a href={story.video} target="_blank" rel="noreferrer" className="link link-primary">Vídeo ↗</a>
            )}
            <Compartilhar id={story.id} links={story.links} titulo={`${story.parlamentar} (${story.partido}-${story.uf})`}
              imagem={`/citacao/${story.id}/quadrado`} />
          </div>
        </footer>
      </div>
    </dialog>
  );
}

// Começa num tamanho pela quantidade de texto e encolhe até caber (piso de 16 px). Se nem assim
// couber, a área rola: cortar o trecho nunca é opção.
function Trecho({ texto, borda }: { texto: string; borda: string }) {
  const ref = useRef<HTMLQuoteElement>(null);
  const inicial = texto.length <= 160 ? 30 : texto.length <= 260 ? 26 : texto.length <= 360 ? 22 : 20;
  const [tamanho, setTamanho] = useState(inicial);
  const [rola, setRola] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    const area = el?.parentElement;
    if (!el || !area) return;
    const ajustar = () => {
      let t = inicial;
      el.style.fontSize = `${t}px`;
      const cabe = () => el.scrollHeight <= area.clientHeight - 32;
      while (!cabe() && t > 16) {
        t -= 1;
        el.style.fontSize = `${t}px`;
      }
      setTamanho(t);
      setRola(!cabe());
    };
    ajustar();
    const obs = new ResizeObserver(ajustar);
    obs.observe(area);
    return () => obs.disconnect();
  }, [inicial]);
  return (
    <blockquote
      ref={ref}
      className={`border-l-4 ${borda} pl-4 font-serif leading-snug ${rola ? 'max-h-full touch-pan-y overflow-y-auto' : ''}`}
      style={{ fontSize: `${tamanho}px` }}
    >
      “{texto}”
    </blockquote>
  );
}
