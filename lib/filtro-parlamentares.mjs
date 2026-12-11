// Filtros da tela de parlamentares do painel (puro, testado em filtro-parlamentares.test.mjs).
// Vale para quem está em exercício nas Casas e para quem já é acompanhado.

export const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/**
 * Lê os filtros do endereço. Nome com menos de 3 letras é ignorado; partido e UF em maiúsculas;
 * casa só 'camara' ou 'senado'. `ativo` diz se há algum filtro (sem filtro, não lista as Casas).
 */
export function lerFiltros(sp = {}) {
  const nome = String(sp.busca ?? '').trim();
  const partido = String(sp.partido ?? '').trim().toUpperCase();
  const uf = String(sp.uf ?? '').trim().toUpperCase();
  const casa = sp.casa === 'camara' || sp.casa === 'senado' ? sp.casa : '';
  const f = { nome: nome.length >= 3 ? nome : '', partido, uf, casa };
  return { ...f, digitado: nome, ativo: Boolean(f.nome || f.partido || f.uf || f.casa) };
}

/** Aplica os filtros. Partido compara sem acento e sem diferença de caixa (UNIÃO = Uniao). */
export function filtrar(lista, f) {
  const termo = normalizar(f.nome);
  const partido = normalizar(f.partido);
  return lista.filter((p) =>
    (!f.casa || p.casa === f.casa)
    && (!f.uf || p.uf.toUpperCase() === f.uf)
    && (!partido || normalizar(p.partido) === partido)
    && (!termo || normalizar(`${p.nome} ${p.nomeCompleto ?? ''}`).includes(termo)));
}

/** Partidos presentes nas listas, com quantos em cada um, por ordem alfabética. Ignora sigla vazia. */
export function contarPartidos(...listas) {
  const mapa = new Map();
  for (const p of listas.flat()) {
    const sigla = String(p.partido ?? '').trim();
    if (!sigla) continue;
    const chave = normalizar(sigla);
    const atual = mapa.get(chave);
    if (atual) atual.total += 1;
    else mapa.set(chave, { sigla, total: 1 });
  }
  return [...mapa.values()].sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR'));
}

/** Endereço da tela com os filtros (sem os vazios). */
export function urlFiltros(f, base = '/admin/parlamentares') {
  const q = new URLSearchParams();
  if (f.digitado ?? f.nome) q.set('busca', f.digitado ?? f.nome);
  if (f.partido) q.set('partido', f.partido);
  if (f.uf) q.set('uf', f.uf);
  if (f.casa) q.set('casa', f.casa);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
