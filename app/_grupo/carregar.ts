// Páginas de partido (/partido/pt) e de estado (/uf/df): as citações publicadas feitas quando o
// parlamentar era daquele partido ou UF (gravado em cada fala na coleta). Sem citação: 404.
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { carregar } from '@/lib/dados';
import { slugificar, urlPartido, urlUf } from '@/lib/site';
import { doEstado, nomeDoEstado } from '@/lib/ufs';

export type TipoGrupo = 'partido' | 'uf';

export const carregarGrupo = cache(async (tipo: TipoGrupo, segmento: string) => {
  const chave = decodeURIComponent(segmento).toLowerCase();
  const { citacoes: todas, temas } = await carregar();
  // c.partido / c.uf: os da época da fala.
  const citacoes = todas.filter((c) => (tipo === 'partido' ? slugificar(c.partido) === chave : c.uf.toLowerCase() === chave));
  if (citacoes.length === 0) notFound();
  const valor = tipo === 'partido' ? citacoes[0].partido : citacoes[0].uf;

  const porPessoa = new Map<string, { casa: 'camara' | 'senado'; id: string; nome: string; partido: string; uf: string; citacoes: number }>();
  for (const c of citacoes) {
    const k = `${c.casa}:${c.parlamentarId}`;
    const p = porPessoa.get(k) ?? { casa: c.casa, id: c.parlamentarId, nome: c.parlamentar, partido: c.partido, uf: c.uf, citacoes: 0 };
    p.citacoes++;
    porPessoa.set(k, p);
  }
  const parlamentares = [...porPessoa.values()].sort((a, b) => b.citacoes - a.citacoes || a.nome.localeCompare(b.nome, 'pt-BR'));

  return {
    tipo,
    valor,
    temas,
    citacoes,
    parlamentares,
    url: tipo === 'partido' ? urlPartido(valor) : urlUf(valor),
    rotulo: tipo === 'partido' ? 'Partido' : 'Estado',
    titulo: tipo === 'partido' ? valor : nomeDoEstado(valor),
    // "do PT" / "do Distrito Federal" (para frases).
    de: tipo === 'partido' ? `do ${valor}` : doEstado(valor),
  };
});

export const contagemGrupo = (citacoes: number, parlamentares: number) =>
  `${citacoes} ${citacoes === 1 ? 'citação' : 'citações'} de ${parlamentares} ${parlamentares === 1 ? 'parlamentar' : 'parlamentares'}`;
