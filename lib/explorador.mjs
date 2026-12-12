// Regras puras do explorador de votos (app/projeto/[slug]/votacao/[id]/Explorador.tsx). Testadas em
// explorador.test.mjs. Voto compacto: [nome, partido, uf, voto, voto oficial, id oficial].
import { orientacaoDoPartido, seguiuOrientacao } from '../scripts/votacoes.mjs';

/** @typedef {'sim' | 'nao' | 'abstencao' | 'obstrucao' | 'ausente' | 'outro'} Voto */
/** @typedef {[string, string, string, Voto, string, number]} VotoCompacto */
/** @typedef {'sim' | 'nao' | 'abstencao' | 'outros' | 'ausente'} Grupo */

/** Grupos na ordem do hemiciclo e da lista: Sim à esquerda, Não à direita. Obstrução conta como "outros". */
export const GRUPOS = /** @type {const} */ (['sim', 'abstencao', 'outros', 'ausente', 'nao']);
export const NOME_GRUPO = { sim: 'Sim', nao: 'Não', abstencao: 'Abstenção', outros: 'Outros', ausente: 'Ausentes' };
/** @returns {Grupo} */
export const grupo = (/** @type {Voto} */ v) => (v === 'obstrucao' || v === 'outro' ? 'outros' : v);

export const semAcento = (/** @type {string} */ s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * @typedef {{ grupo?: Grupo | '', partido?: string, uf?: string, q?: string }} Filtros
 * @param {VotoCompacto} v @param {Filtros} f @param {{ semPartido?: boolean }} [o]
 */
export function passa(v, f, o = {}) {
  if (f.grupo && grupo(v[3]) !== f.grupo) return false;
  if (!o.semPartido && f.partido && v[1] !== f.partido) return false;
  if (f.uf && v[2] !== f.uf) return false;
  if (f.q && !semAcento(v[0]).includes(semAcento(f.q))) return false;
  return true;
}

/**
 * Tabela por partido (maiores primeiro): votos por grupo, orientação e quanto seguiu (% dos presentes que
 * votaram como a bancada orientou; null sem orientação Sim ou Não).
 * @param {VotoCompacto[]} votos @param {{ bancada: string, orientacao: string, partidos: string[] }[]} orientacoes
 */
export function porPartido(votos, orientacoes) {
  /** @type {Map<string, { partido: string, n: number, sim: number, nao: number, abstencao: number, outros: number, ausente: number, seguiram: number, presentes: number }>} */
  const m = new Map();
  for (const v of votos) {
    const p = m.get(v[1]) ?? { partido: v[1], n: 0, sim: 0, nao: 0, abstencao: 0, outros: 0, ausente: 0, seguiram: 0, presentes: 0 };
    p.n++;
    p[grupo(v[3])]++;
    m.set(v[1], p);
  }
  return [...m.values()].map((p) => {
    const orientacao = orientacaoDoPartido(p.partido, orientacoes);
    let seguiu = null;
    if (orientacao === 'Sim' || orientacao === 'Não') {
      const presentes = votos.filter((v) => v[1] === p.partido && v[3] !== 'ausente');
      const seguiram = presentes.filter((v) => seguiuOrientacao(v[3], orientacao)).length;
      seguiu = presentes.length ? Math.round((seguiram / presentes.length) * 100) : null;
    }
    return { ...p, orientacao, seguiu };
  }).sort((a, b) => b.n - a.n || a.partido.localeCompare(b.partido));
}

/**
 * Cadeiras de um hemiciclo: `n` pontos em fileiras concêntricas, ordenados da esquerda para a direita
 * (ângulo de 180° a 0°), para que grupos consecutivos virem fatias. Coordenadas com o centro em (0, 0),
 * raio externo 1, y para cima.
 * @param {number} n @returns {{ x: number, y: number, r: number }[]}
 */
export function cadeiras(n) {
  if (n <= 0) return [];
  const fileiras = Math.max(2, Math.min(12, Math.round(Math.sqrt(n / 3.5))));
  const r0 = 0.38;
  const raios = Array.from({ length: fileiras }, (_, i) => r0 + ((1 - r0) * i) / (fileiras - 1));
  const soma = raios.reduce((a, b) => a + b, 0);
  // Cadeiras por fileira proporcionais ao raio (maior resto).
  const brutas = raios.map((r) => (n * r) / soma);
  const qtd = brutas.map(Math.floor);
  let falta = n - qtd.reduce((a, b) => a + b, 0);
  brutas.map((b, i) => [b - Math.floor(b), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (falta-- > 0) qtd[i]++; });
  const pontos = [];
  raios.forEach((r, i) => {
    const k = qtd[i];
    for (let j = 0; j < k; j++) {
      const ang = k === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (k - 1);
      pontos.push({ x: r * Math.cos(ang), y: r * Math.sin(ang), r, ang });
    }
  });
  pontos.sort((a, b) => b.ang - a.ang || a.r - b.r);
  // Raio da marca: metade do espaço entre fileiras, sem passar do espaço entre cadeiras da fileira externa.
  const passo = (1 - r0) / (fileiras - 1);
  const raio = Math.min(passo * 0.42, (Math.PI / Math.max(1, qtd[fileiras - 1] - 1)) * 0.42);
  return pontos.map(({ x, y }) => ({ x, y, r: raio }));
}

/**
 * Ordem das cadeiras. Por voto: Sim, Abstenção, Outros, Ausentes, Não. Por partido: partidos do que mais
 * votou Sim (proporcionalmente) ao que mais votou Não; dentro do partido, pela mesma ordem de votos.
 * @param {VotoCompacto[]} votos @param {'voto' | 'partido'} modo @returns {number[]} índices em `votos`
 */
export function ordemDasCadeiras(votos, modo) {
  const pesoGrupo = (/** @type {VotoCompacto} */ v) => GRUPOS.indexOf(grupo(v[3]));
  const idx = votos.map((_, i) => i);
  if (modo === 'voto') return idx.sort((a, b) => pesoGrupo(votos[a]) - pesoGrupo(votos[b]) || votos[a][1].localeCompare(votos[b][1]) || a - b);
  const saldo = new Map();
  for (const v of votos) {
    const s = saldo.get(v[1]) ?? { sim: 0, nao: 0, n: 0 };
    s.n++;
    if (v[3] === 'sim') s.sim++;
    if (v[3] === 'nao') s.nao++;
    saldo.set(v[1], s);
  }
  const chave = (/** @type {string} */ p) => { const s = saldo.get(p); return (s.nao - s.sim) / s.n; };
  return idx.sort((a, b) => chave(votos[a][1]) - chave(votos[b][1]) || votos[a][1].localeCompare(votos[b][1])
    || pesoGrupo(votos[a]) - pesoGrupo(votos[b]) || a - b);
}
