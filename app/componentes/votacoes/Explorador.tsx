'use client';

// Explorador de uma votação nominal: hemiciclo por voto ou por partido, tabela dos partidos (orientação e
// quanto seguiu) e lista por deputado/senador. Filtros de voto, partido, UF e nome (sem acento) valem
// para as três visões e ficam no endereço (?ver=&voto=&partido=&uf=&q=), para compartilhar o recorte.
// Regras puras em lib/explorador.mjs (testadas).

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { Casa, VotoCompacto } from '@/lib/dados';
import { GRUPOS, NOME_GRUPO, cadeiras, grupo, ordemDasCadeiras, passa, porPartido, semAcento } from '@/lib/explorador.mjs';
import { urlParlamentar } from '@/lib/site';
import { Avatar } from '../Avatar';

export type Visao = 'voto' | 'partido' | 'lista';
type Grupo = (typeof GRUPOS)[number];
type Orientacao = { bancada: string; orientacao: string; partidos: string[] };

// Classes escritas inteiras (o Tailwind não gera classes montadas por variável).
const FILL: Record<Grupo, string> = {
  sim: 'fill-voto-sim', nao: 'fill-voto-nao', abstencao: 'fill-voto-abs', outros: 'fill-voto-outro', ausente: 'fill-voto-ausente',
};
const BG: Record<Grupo, string> = {
  sim: 'bg-voto-sim', nao: 'bg-voto-nao', abstencao: 'bg-voto-abs', outros: 'bg-voto-outro', ausente: 'bg-voto-ausente',
};

export function Explorador({ casa, votos, orientacoes, perfis, inicial }: {
  casa: Casa; votos: VotoCompacto[]; orientacoes: Orientacao[]; perfis: number[];
  inicial: { ver: Visao; voto: Grupo | ''; partido: string; uf: string; q: string };
}) {
  const [ver, setVer] = useState<Visao>(inicial.ver);
  const [voto, setVoto] = useState<Grupo | ''>(inicial.voto);
  const [partido, setPartido] = useState(inicial.partido);
  const [uf, setUf] = useState(inicial.uf);
  const [q, setQ] = useState(inicial.q);
  const [foco, setFoco] = useState<number | null>(null);

  // Endereço acompanha o recorte, sem nova visita ao servidor.
  useEffect(() => {
    const u = new URL(window.location.href);
    for (const [k, val] of [['ver', ver === 'voto' ? '' : ver], ['voto', voto], ['partido', partido], ['uf', uf], ['q', q.trim()]]) {
      if (val) u.searchParams.set(k, val); else u.searchParams.delete(k);
    }
    window.history.replaceState(window.history.state, '', u);
  }, [ver, voto, partido, uf, q]);

  const filtros = { grupo: voto, partido, uf, q };
  const filtrando = Boolean(voto || partido || uf || q.trim());
  const visiveis = votos.filter((v) => passa(v, filtros));
  const partidos = useMemo(() => [...new Set(votos.map((v) => v[1]))].sort((a, b) => a.localeCompare(b)), [votos]);
  const ufs = useMemo(() => [...new Set(votos.map((v) => v[2]))].sort(), [votos]);
  const comPerfil = useMemo(() => new Set(perfis), [perfis]);
  const votante = casa === 'camara' ? 'deputado' : 'senador';

  const limpar = () => { setVoto(''); setPartido(''); setUf(''); setQ(''); };
  const abas: [Visao, string][] = [['voto', 'Por voto'], ['partido', 'Por partido'], ['lista', casa === 'camara' ? 'Por deputado' : 'Por senador']];

  return (
    <section aria-labelledby="quem-votou" className="flex flex-col gap-4">
      <h2 id="quem-votou" className="text-xl font-bold">Quem votou</h2>

      <div role="tablist" className="tabs tabs-border">
        {abas.map(([k, rotulo]) => (
          <button key={k} type="button" role="tab" aria-selected={ver === k} className={`tab ${ver === k ? 'tab-active' : ''}`}
            onClick={() => setVer(k)}>
            {rotulo}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs">
          Voto
          <select className="select select-sm w-32" value={voto} onChange={(e) => setVoto(e.target.value as Grupo | '')}>
            <option value="">Todos</option>
            {GRUPOS.map((g) => <option key={g} value={g}>{NOME_GRUPO[g]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          Partido
          <select className="select select-sm w-32" value={partido} onChange={(e) => setPartido(e.target.value)}>
            <option value="">Todos</option>
            {partidos.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          UF
          <select className="select select-sm w-24" value={uf} onChange={(e) => setUf(e.target.value)}>
            <option value="">Todas</option>
            {ufs.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs">
          Nome
          <input type="search" className="input input-sm w-full" value={q} placeholder={`Buscar ${votante}`}
            onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-sm text-base-content/70" aria-live="polite">
        {filtrando ? `${visiveis.length} de ${votos.length} ${votante}s` : `${votos.length} ${votante}s`}
        {filtrando && <button type="button" className="btn btn-ghost btn-xs" onClick={limpar}>Limpar filtros</button>}
      </p>

      {ver !== 'lista' && (
        <Hemiciclo votos={votos} modo={ver} filtros={filtros} foco={foco} setFoco={setFoco} />
      )}
      {ver === 'voto' && <Legenda votos={visiveis} />}
      {ver === 'partido' && (
        <TabelaPartidos votos={votos.filter((v) => passa(v, filtros, { semPartido: true }))} orientacoes={orientacoes}
          selecionado={partido} escolher={(p) => setPartido(partido === p ? '' : p)} />
      )}
      {ver === 'lista' && <Lista casa={casa} votos={visiveis} comPerfil={comPerfil} votante={votante} />}
    </section>
  );
}

function Hemiciclo({ votos, modo, filtros, foco, setFoco }: {
  votos: VotoCompacto[]; modo: 'voto' | 'partido'; filtros: Parameters<typeof passa>[1];
  foco: number | null; setFoco: (i: number | null) => void;
}) {
  const pontos = useMemo(() => cadeiras(votos.length), [votos.length]);
  const ordem = useMemo(() => ordemDasCadeiras(votos, modo), [votos, modo]);
  const marcas = useMemo(() => ordem.map((iv, ic) => {
    const v = votos[iv];
    const c = pontos[ic];
    const ativo = passa(v, filtros);
    return (
      <circle key={iv} data-i={iv} cx={c.x} cy={-c.y} r={c.r} className={`${FILL[grupo(v[3])]} ${ativo ? '' : 'opacity-15'}`} />
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [ordem, pontos, votos, filtros.grupo, filtros.partido, filtros.uf, filtros.q]);
  const v = foco == null ? null : votos[foco];
  const apontar = (e: React.PointerEvent) => { const i = (e.target as Element).getAttribute('data-i'); setFoco(i == null ? null : Number(i)); };

  return (
    <figure className="flex flex-col items-center gap-1">
      <svg viewBox="-1.04 -1.04 2.08 1.08" className="w-full max-w-lg" role="img"
        aria-label={`Hemiciclo com ${votos.length} cadeiras, ${modo === 'voto' ? 'agrupadas por voto' : 'agrupadas por partido'}. A lista completa está na aba por nome.`}
        onPointerMove={apontar} onPointerDown={apontar}
        onPointerLeave={() => setFoco(null)}>
        {marcas}
      </svg>
      <figcaption className="min-h-6 text-center text-sm">
        {v ? (
          <><span className="font-semibold">{v[0]}</span> ({v[1]}-{v[2]}): {v[4] || NOME_GRUPO[grupo(v[3])]}</>
        ) : modo === 'partido' ? (
          <span className="text-base-content/60">Partidos do que mais votou Sim (à esquerda) ao que mais votou Não.</span>
        ) : (
          <span className="text-base-content/60">Passe o dedo ou o mouse sobre uma cadeira.</span>
        )}
      </figcaption>
    </figure>
  );
}

function Legenda({ votos }: { votos: VotoCompacto[] }) {
  const n = (g: Grupo) => votos.filter((v) => grupo(v[3]) === g).length;
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
      {GRUPOS.map((g) => (
        <li key={g} className="flex items-center gap-1.5">
          <span className={`size-3 rounded-full ${BG[g]}`} aria-hidden="true" />
          {NOME_GRUPO[g]} <span className="font-semibold tabular-nums">{n(g)}</span>
        </li>
      ))}
    </ul>
  );
}

function TabelaPartidos({ votos, orientacoes, selecionado, escolher }: {
  votos: VotoCompacto[]; orientacoes: Orientacao[]; selecionado: string; escolher: (p: string) => void;
}) {
  const linhas = porPartido(votos, orientacoes);
  if (!linhas.length) return <p className="text-sm text-base-content/70">Ninguém com esses filtros.</p>;
  return (
    <div className="-mx-4 overflow-x-auto">
      <table className="table table-sm tabular-nums">
        <caption className="px-4 pb-2 text-left text-xs text-base-content/60">
          Toque num partido para filtrar. “Seguiu”: dos presentes, quantos votaram como a bancada orientou.
        </caption>
        <thead>
          <tr><th>Partido</th><th className="text-right">Sim</th><th className="text-right">Não</th><th className="text-right">Outros</th><th className="text-right">Aus.</th><th>Orientou</th><th className="text-right">Seguiu</th></tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.partido} className={`cursor-pointer hover:bg-base-200 ${selecionado === l.partido ? 'bg-base-200' : ''}`}
              onClick={() => escolher(l.partido)}>
              <th>
                <button type="button" className="font-semibold" aria-pressed={selecionado === l.partido}
                  onClick={(e) => { e.stopPropagation(); escolher(l.partido); }}>
                  {l.partido}
                </button>
                <span className="ml-1 text-xs font-normal text-base-content/60">{l.n}</span>
              </th>
              <td className="text-right">{l.sim}</td>
              <td className="text-right">{l.nao}</td>
              <td className="text-right">{l.abstencao + l.outros}</td>
              <td className="text-right">{l.ausente}</td>
              <td>{l.orientacao ?? '—'}</td>
              <td className="text-right">{l.seguiu == null ? '—' : `${l.seguiu}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lista({ casa, votos, comPerfil, votante }: {
  casa: Casa; votos: VotoCompacto[]; comPerfil: Set<number>; votante: string;
}) {
  if (!votos.length) return <p className="text-sm text-base-content/70">Nenhum {votante} com esses filtros.</p>;
  return (
    <div className="-mx-4 flex flex-col">
      {GRUPOS.map((g) => {
        const doGrupo = votos.filter((v) => grupo(v[3]) === g).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
        if (!doGrupo.length) return null;
        return (
          <section key={g} aria-label={NOME_GRUPO[g]}>
            <h3 className="flex items-center gap-2 border-y border-base-300 bg-base-200/60 px-4 py-1.5 text-sm font-semibold">
              <span className={`size-3 rounded-full ${BG[g]}`} aria-hidden="true" />
              {NOME_GRUPO[g]} <span className="tabular-nums text-base-content/60">{doGrupo.length}</span>
            </h3>
            <ul>
              {doGrupo.map((v) => {
                const nome = (
                  <>
                    <span className="font-semibold">{v[0]}</span>{' '}
                    <span className="text-sm text-base-content/70">{v[1]}-{v[2]}</span>
                  </>
                );
                const diferente = v[4] && semAcento(v[4]) !== semAcento(NOME_GRUPO[g]);
                return (
                  <li key={v[5] || v[0]} className="flex items-center gap-3 border-b border-base-300 px-4 py-2">
                    <Avatar casa={casa} id={v[5]} nome={v[0]} tamanho={32} />
                    <p className="min-w-0 flex-1">
                      {comPerfil.has(v[5]) ? <Link href={urlParlamentar(casa, v[5], v[0])} className="link-hover">{nome}</Link> : nome}
                    </p>
                    {diferente && <span className="text-xs text-base-content/70">{v[4]}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
