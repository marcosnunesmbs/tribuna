import { cache } from 'react';
import { notFound } from 'next/navigation';
import { buscarParlamentar, type Parlamentar } from '@/lib/dados';
import { urlParlamentar } from '@/lib/site';

export const cargo = (casa: Parlamentar['casa']) => (casa === 'camara' ? 'Deputado(a) federal' : 'Senador(a)');

// Compartilhado por página, metadados e imagem (cache: uma consulta por pedido).
// O segmento é "{id oficial}-{nome}"; só o id decide quem é. Sem citação publicada: 404.
export const carregarParlamentar = cache(async (casa: string, segmento: string) => {
  if (casa !== 'camara' && casa !== 'senado') notFound();
  const id = Number(decodeURIComponent(segmento).match(/^(\d+)(?:-|$)/)?.[1]);
  if (!id) notFound();
  const r = await buscarParlamentar(casa, id);
  if (!r || r.citacoes.length === 0) notFound();
  return { ...r, url: urlParlamentar(casa, id, r.parlamentar.nome) };
});

// Temas das citações, do mais citado para o menos.
export function temasMaisCitados(citacoes: { temas: string[] }[]) {
  const n = new Map<string, number>();
  for (const c of citacoes) for (const t of c.temas) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}
