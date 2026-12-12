// Formato do que vai para o Langfuse (puro, testado em rastreio-formato.test.mjs).

/**
 * Uso normalizado dos motores (ia.mjs) -> usageDetails do Langfuse. Lá cada chave é um balde
 * separado (nenhum token contado duas vezes): `input` sem o cache, `output` sem o raciocínio.
 * Sem uso informado (Antigravity), undefined.
 */
export function usoParaLangfuse(uso) {
  if (!uso) return undefined;
  const d = {
    input: Math.max(0, uso.entrada - uso.entradaCache),
    output: uso.saida,
  };
  if (uso.entradaCache > 0) d.input_cached_tokens = uso.entradaCache;
  if (uso.raciocinio > 0) d.output_reasoning_tokens = uso.raciocinio;
  return d;
}

/** Entrada do trace: a fala como o revisor precisa ver (quem, quando, o texto oficial). */
export const entradaDaFala = (fala) => ({
  parlamentar: `${fala.parlamentar} (${fala.partido}-${fala.uf})`,
  casa: fala.casa,
  data: fala.data,
  tipo: fala.tipo,
  transcricao: fala.transcricao,
});

/** Saída do trace: o resultado da análise, sem o parágrafo de contexto (já está na entrada). */
export function resumoDaAnalise(r) {
  if (r.tipo === 'citacao') {
    return { resultado: 'citacao', trecho: r.trecho, temas: r.temas, ...(r.projetos?.length ? { projetos: r.projetos } : {}), motivo: r.motivo };
  }
  if (r.tipo === 'rejeitada') return { resultado: 'rejeitada', motivo: r.motivo, trechoIa: r.trechoIa };
  return { resultado: r.tipo, motivo: r.motivo };
}
