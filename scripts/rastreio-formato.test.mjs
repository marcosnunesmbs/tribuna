import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entradaDaFala, resumoDaAnalise, usoParaLangfuse } from './rastreio-formato.mjs';

test('usoParaLangfuse separa cache e raciocínio em baldes próprios', () => {
  assert.deepEqual(
    usoParaLangfuse({ entrada: 1000, entradaCache: 800, saida: 50, raciocinio: 30, custo: null, idExterno: null }),
    { input: 200, output: 50, input_cached_tokens: 800, output_reasoning_tokens: 30 },
  );
  assert.deepEqual(usoParaLangfuse({ entrada: 10, entradaCache: 0, saida: 5, raciocinio: 0 }), { input: 10, output: 5 });
  assert.equal(usoParaLangfuse(null), undefined);
});

test('entradaDaFala e resumoDaAnalise mostram o que o revisor precisa', () => {
  const fala = { parlamentar: 'Ana Ficticia', partido: 'PX', uf: 'AC', casa: 'camara', data: '01/12/2026', tipo: 'Breves', transcricao: 'Texto.' };
  assert.deepEqual(entradaDaFala(fala), { parlamentar: 'Ana Ficticia (PX-AC)', casa: 'camara', data: '01/12/2026', tipo: 'Breves', transcricao: 'Texto.' });
  assert.deepEqual(resumoDaAnalise({ tipo: 'citacao', trecho: 'T', contexto: 'C', temas: ['saude'], motivo: 'M' }),
    { resultado: 'citacao', trecho: 'T', temas: ['saude'], motivo: 'M' });
  assert.deepEqual(resumoDaAnalise({ tipo: 'nada', motivo: 'sem' }), { resultado: 'nada', motivo: 'sem' });
});
