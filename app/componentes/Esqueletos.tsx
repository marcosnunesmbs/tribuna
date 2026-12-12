// Skeleton screens: a forma da página enquanto o servidor busca os dados (usadas nos `loading.tsx`
// das rotas e no Suspense da coluna da direita). Mesmas medidas das peças reais (Card, perfil, listas)
// para a página não "pular" quando o conteúdo chega. Cor e animação vêm do `skeleton` do daisyUI,
// que já respeita o movimento reduzido.
import type { ReactNode } from 'react';

/** Um retângulo cinza. Largura e altura por classe (ex.: "h-4 w-32"). */
export function Bloco({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

/** Embrulho de cada esqueleto: avisa o leitor de tela uma vez, sem ler os blocos. */
export function Carregando({ children, rotulo = 'Carregando…', className = 'flex flex-col gap-4' }: {
  children: ReactNode; rotulo?: string; className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{rotulo}</span>
      {children}
    </div>
  );
}

// Larguras fixas (não aleatórias): o HTML do servidor e o do navegador precisam ser iguais.
const LINHAS = [['w-full', 'w-11/12', 'w-2/3'], ['w-full', 'w-3/4'], ['w-full', 'w-full', 'w-5/6', 'w-1/2']];

/** Mesma forma do `Card`: foto, nome/partido/Casa, data, citação, temas e ações. */
export function CardEsqueleto({ variante = 0 }: { variante?: number }) {
  const linhas = LINHAS[variante % LINHAS.length];
  return (
    <div className="flex gap-3 border-b border-base-300 px-4 py-4">
      <Bloco className="size-11 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <Bloco className="h-4 w-36" />
            <Bloco className="h-4 w-14" />
            <Bloco className="h-4 w-12 rounded-full" />
          </div>
          <Bloco className="h-3.5 w-24" />
        </div>
        <div className="flex flex-col gap-2 py-0.5">
          {linhas.map((w, i) => <Bloco key={i} className={`h-5 ${w}`} />)}
        </div>
        <div className="flex gap-2">
          <Bloco className="h-5 w-20 rounded-full" />
          <Bloco className="h-5 w-24 rounded-full" />
        </div>
        <div className="flex gap-3">
          {[0, 1, 2].map((i) => <Bloco key={i} className="size-8 rounded-full" />)}
          <Bloco className="ml-auto h-8 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/** Lista de citações encostada nas bordas, como no feed. */
export function ListaEsqueleto({ n = 3, borda = true }: { n?: number; borda?: boolean }) {
  return (
    <div className={`-mx-4 ${borda ? 'border-t border-base-300' : ''}`}>
      {Array.from({ length: n }, (_, i) => <CardEsqueleto key={i} variante={i} />)}
    </div>
  );
}

/** Filtro por Casa (badges) das páginas de tema, partido e UF. */
export function BadgesEsqueleto({ n = 3 }: { n?: number }) {
  return (
    <div className="flex gap-2">
      {Array.from({ length: n }, (_, i) => <Bloco key={i} className="h-5 w-24 rounded-full" />)}
    </div>
  );
}

/** Coluna da direita: busca e "Temas em alta". */
export function ColunaDireitaEsqueleto() {
  return (
    <Carregando rotulo="Carregando temas em alta…">
      <Bloco className="h-10 w-full rounded-full" />
      <div className="flex flex-col gap-3 rounded-box border border-base-300 p-4">
        <Bloco className="h-5 w-32" />
        {['w-40', 'w-32', 'w-44', 'w-28', 'w-36'].map((w, i) => (
          <div key={i} className="flex items-center gap-2">
            <Bloco className="h-4 w-5" />
            <Bloco className={`h-4 ${w}`} />
            <Bloco className="ml-auto h-4 w-5" />
          </div>
        ))}
      </div>
    </Carregando>
  );
}

/** Cabeçalho das páginas de partido e UF (logo, título, texto e parlamentares). */
export function GrupoEsqueleto({ logo }: { logo: boolean }) {
  return (
    <Carregando>
      <div className="-mx-4 -mt-4 flex flex-col gap-3 border-b border-base-300 px-4 py-4">
        <div className="flex items-center gap-4">
          {logo && <Bloco className="size-18 shrink-0 rounded-full" />}
          <div className="flex flex-col gap-2">
            <Bloco className="h-4 w-20" />
            <Bloco className="h-8 w-56" />
          </div>
        </div>
        <Bloco className="h-4 w-full max-w-md" />
        <div className="flex flex-wrap gap-2">
          {['w-40', 'w-36', 'w-44', 'w-32'].map((w, i) => <Bloco key={i} className={`h-9 ${w} rounded-full`} />)}
        </div>
      </div>
      <BadgesEsqueleto />
      <ListaEsqueleto />
    </Carregando>
  );
}

/** Conteúdo de uma aba do painel (sem cartão): duas seções separadas por linha. */
export function AbaEsqueleto() {
  return (
    <Carregando rotulo="Carregando a aba…" className="flex flex-col divide-y divide-base-300">
      {[0, 1].map((s) => (
        <div key={s} className="flex flex-col gap-3 py-6 first:pt-0">
          <Bloco className="h-6 w-48" />
          <Bloco className="h-4 w-full" />
          <Bloco className="h-4 w-5/6" />
          <Bloco className="h-4 w-2/3" />
          <Bloco className="mt-2 h-10 w-36" />
        </div>
      ))}
    </Carregando>
  );
}

/** Painel: título e seções em cartão. */
export function PainelEsqueleto({ secoes = 2 }: { secoes?: number }) {
  return (
    <Carregando>
      <Bloco className="h-8 w-56" />
      {Array.from({ length: secoes }, (_, s) => (
        <div key={s} className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-6">
          <Bloco className="h-6 w-40" />
          <Bloco className="h-4 w-full" />
          <Bloco className="h-4 w-5/6" />
          <Bloco className="h-4 w-2/3" />
          <Bloco className="mt-2 h-10 w-32" />
        </div>
      ))}
    </Carregando>
  );
}

/** Barra do placar (`BarraPlacar`): a barra e a linha dos números. */
export function PlacarEsqueleto() {
  return (
    <div className="flex flex-col gap-2">
      <Bloco className="h-6 w-full rounded-full" />
      <Bloco className="h-4 w-64" />
    </div>
  );
}

/** Cartão de resultado da página do projeto (Casa, data, resultado e placar). */
export function ResultadoEsqueleto() {
  return (
    <div className="flex flex-col gap-2 rounded-box border border-base-300 p-4">
      <Bloco className="h-4 w-40" />
      <Bloco className="h-6 w-56" />
      <PlacarEsqueleto />
    </div>
  );
}

/** Explorador de votos: abas, filtros e o hemiciclo. */
export function ExploradorEsqueleto() {
  return (
    <div className="flex flex-col gap-4">
      <Bloco className="h-7 w-32" />
      <div className="flex gap-4"><Bloco className="h-8 w-20" /><Bloco className="h-8 w-24" /><Bloco className="h-8 w-28" /></div>
      <div className="flex gap-2"><Bloco className="h-8 w-32" /><Bloco className="h-8 w-32" /><Bloco className="h-8 w-24" /><Bloco className="h-8 flex-1" /></div>
      <Bloco className="mx-auto aspect-[2/1] w-full max-w-lg rounded-t-full" />
    </div>
  );
}

/** Aba "Mandato" do perfil: seções com título, barras e números (mesmas medidas de `Mandato.tsx`). */
export function MandatoEsqueleto() {
  return (
    <Carregando rotulo="Buscando os dados do mandato…" className="-mx-4 -mt-4 flex flex-col">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3 border-b border-base-300 px-4 py-4">
          <Bloco className="h-5 w-40" />
          {i === 1 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((j) => <Bloco key={j} className="h-12 w-full" />)}
            </div>
          ) : (
            <>
              <Bloco className="h-3.5 w-full" />
              <Bloco className="h-3 w-2/3" />
              <Bloco className="h-3.5 w-full" />
            </>
          )}
        </div>
      ))}
      <p className="px-4 py-3 text-sm text-base-content/60">Buscando na Casa…</p>
    </Carregando>
  );
}
