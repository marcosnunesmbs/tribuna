import { cache } from 'react';
import { notFound } from 'next/navigation';
import { buscarTema, projetosDoTema } from '@/lib/dados';

// Compartilhado por página, metadados e imagem. Tema inexistente, ou sem citação publicada e sem projeto
// acompanhado (tema novo criado a partir de um projeto): 404. Tema desativado com histórico continua com página.
export const carregarTema = cache(async (slug: string) => {
  const r = await buscarTema(decodeURIComponent(slug));
  if (!r || (r.citacoes.length === 0 && (await projetosDoTema(r.tema.slug)).length === 0)) notFound();
  const parlamentares = new Set(r.citacoes.map((c) => `${c.casa}:${c.parlamentarId}`)).size;
  return { ...r, parlamentares };
});

export const rotuloTipo = (tipo: 'tema' | 'projeto') => (tipo === 'projeto' ? 'Projeto de lei' : 'Tema');

export const contagem = (citacoes: number, parlamentares: number) =>
  `${citacoes} ${citacoes === 1 ? 'citação' : 'citações'} de ${parlamentares} ${parlamentares === 1 ? 'parlamentar' : 'parlamentares'}`;
