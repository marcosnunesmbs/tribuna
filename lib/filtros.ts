import type { Citacao } from './dados';
import { buscar } from './busca.mjs';

export const CAMPOS = ['q', 'parlamentar', 'tema', 'casa', 'partido', 'uf', 'de', 'ate'] as const;
export type Filtros = Partial<Record<(typeof CAMPOS)[number], string>>;

export type Marcas = [number, number][];
/** Onde a busca achou as palavras: nível (0 frase na citação ... 3 só no contexto) e o que marcar. */
export type Achado = { nivel: number; trecho: Marcas; contexto?: { texto: string; marcas: Marcas } };
export type Resultado = { c: Citacao; achado?: Achado };

/**
 * Aplica os filtros. Com texto (`q`), as palavras são procuradas na citação, no nome e no parágrafo
 * (`lib/busca.mjs`) e a lista vem ordenada: primeiro as que têm as palavras na própria citação.
 */
export function filtrar(lista: Citacao[], f: Filtros): Resultado[] {
  const filtrada = lista.filter(
    (c) =>
      (!f.parlamentar || c.parlamentarId === f.parlamentar) &&
      (!f.tema || c.temas.includes(f.tema)) &&
      (!f.casa || c.casa === f.casa) &&
      (!f.partido || c.partido === f.partido) &&
      (!f.uf || c.uf === f.uf) &&
      (!f.de || c.data.slice(0, 10) >= f.de) &&
      (!f.ate || c.data.slice(0, 10) <= f.ate),
  );
  if (!f.q?.trim()) return filtrada.map((c) => ({ c }));
  return buscar(filtrada, f.q) as Resultado[];
}
