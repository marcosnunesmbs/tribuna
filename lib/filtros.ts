import type { Citacao } from './dados';

export const CAMPOS = ['q', 'parlamentar', 'tema', 'casa', 'partido', 'uf', 'de', 'ate'] as const;
export type Filtros = Partial<Record<(typeof CAMPOS)[number], string>>;

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filtrar(lista: Citacao[], f: Filtros) {
  const q = f.q ? normalizar(f.q) : '';
  return lista.filter(
    (c) =>
      (!q || normalizar(`${c.trecho} ${c.contexto} ${c.parlamentar}`).includes(q)) &&
      (!f.parlamentar || c.parlamentarId === f.parlamentar) &&
      (!f.tema || c.temas.includes(f.tema)) &&
      (!f.casa || c.casa === f.casa) &&
      (!f.partido || c.partido === f.partido) &&
      (!f.uf || c.uf === f.uf) &&
      (!f.de || c.data.slice(0, 10) >= f.de) &&
      (!f.ate || c.data.slice(0, 10) <= f.ate),
  );
}
