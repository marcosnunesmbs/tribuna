// Barra do placar: Sim | Abstenção | Outros | Ausentes | Não, proporcional ao total de cadeiras da
// votação, com a linha do quórum e os números sempre escritos (a cor nunca é a única informação).
// Cores dos votos em app/globals.css (--voto-*), nunca as das Casas.

export type Placar = { sim: number; nao: number; abstencao: number; obstrucao?: number; outros: number; ausentes: number };

// Classes escritas inteiras (o Tailwind não gera classes montadas por variável).
export const COR_VOTO = {
  sim: 'bg-voto-sim',
  nao: 'bg-voto-nao',
  abstencao: 'bg-voto-abs',
  outro: 'bg-voto-outro',
  ausente: 'bg-voto-ausente',
} as const;

const fmt = (n: number) => n.toLocaleString('pt-BR');

export function BarraPlacar({ p, quorum, compacta = false, rotulo }: {
  p: Placar; quorum?: number | null; compacta?: boolean; rotulo?: string;
}) {
  const outros = p.outros + (p.obstrucao ?? 0);
  const partes = [
    { chave: 'sim', n: p.sim, cor: COR_VOTO.sim, nome: 'Sim' },
    { chave: 'abs', n: p.abstencao, cor: COR_VOTO.abstencao, nome: 'Abstenção' },
    { chave: 'outros', n: outros, cor: COR_VOTO.outro, nome: p.obstrucao ? 'Obstrução e outros' : 'Outros' },
    { chave: 'ausentes', n: p.ausentes, cor: COR_VOTO.ausente, nome: 'Ausentes' },
    { chave: 'nao', n: p.nao, cor: COR_VOTO.nao, nome: 'Não' },
  ];
  const total = partes.reduce((s, x) => s + x.n, 0);
  if (total === 0) return null;
  const quorumPct = quorum && quorum <= total ? (quorum / total) * 100 : null;
  const descricao = `${rotulo ? `${rotulo}: ` : ''}${partes.filter((x) => x.n > 0).map((x) => `${x.nome} ${fmt(x.n)}`).join(', ')}${quorum ? `. Quórum exigido: ${fmt(quorum)} votos Sim` : ''}`;

  return (
    <figure className="flex flex-col gap-1.5" aria-label={descricao}>
      <div className="relative" aria-hidden="true">
        <div className={`flex w-full gap-0.5 ${compacta ? 'h-2.5' : 'h-4'}`}>
          {partes.filter((x) => x.n > 0).map((x, i, vis) => (
            <span key={x.chave} title={`${x.nome}: ${fmt(x.n)}`}
              className={`${x.cor} min-w-0.5 ${i === 0 ? 'rounded-l' : ''} ${i === vis.length - 1 ? 'rounded-r' : ''}`}
              style={{ flexGrow: x.n, flexBasis: 0 }} />
          ))}
        </div>
        {quorumPct != null && (
          <span className="absolute -top-1 -bottom-1 w-0.5 bg-base-content" style={{ left: `calc(${quorumPct}% - 1px)` }} />
        )}
      </div>
      <figcaption aria-hidden="true" className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums ${compacta ? 'text-xs' : 'text-sm'}`}>
        <span><Ponto cor={COR_VOTO.sim} /> Sim <b>{fmt(p.sim)}</b></span>
        <span><Ponto cor={COR_VOTO.nao} /> Não <b>{fmt(p.nao)}</b></span>
        {p.abstencao > 0 && <span className="text-base-content/70"><Ponto cor={COR_VOTO.abstencao} /> Abstenção {fmt(p.abstencao)}</span>}
        {outros > 0 && <span className="text-base-content/70"><Ponto cor={COR_VOTO.outro} /> {p.obstrucao ? 'Obstrução/outros' : 'Outros'} {fmt(outros)}</span>}
        {p.ausentes > 0 && <span className="text-base-content/70"><Ponto cor={COR_VOTO.ausente} /> Ausentes {fmt(p.ausentes)}</span>}
        {quorum ? <span className="text-base-content/70">┃ quórum {fmt(quorum)}</span> : null}
      </figcaption>
    </figure>
  );
}

export const Ponto = ({ cor }: { cor: string }) => (
  <span className={`inline-block size-2.5 rounded-full align-middle ${cor}`} aria-hidden="true" />
);
