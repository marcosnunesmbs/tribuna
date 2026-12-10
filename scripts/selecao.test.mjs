import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analisar } from './selecao.mjs';

// Parlamentar fictício.
const FALA = {
  parlamentar: 'Deputada Fictícia', partido: 'PXX', uf: 'ZZ', casa: 'camara', data: '01/12/2026', tipo: 'Breves Comunicações',
  transcricao: 'Senhor Presidente, a escola pública precisa de merenda de qualidade todos os dias para cada criança deste país.',
};
const TEMAS = [{ slug: 'educacao', nome: 'Educação', tipo: 'tema', descricao: '', palavrasChave: ['escola'] }];
const USO = { entrada: 100, entradaCache: 0, saida: 20, raciocinio: 0, custo: null, idExterno: null };

// Motor falso: devolve as respostas na ordem, cada uma com uso.
const falso = (...respostas) => async () => ({ resposta: respostas.shift(), uso: { ...USO } });

test('analisar: uma chamada à IA, um aviso de uso', async () => {
  const usos = [];
  const r = await analisar(FALA, TEMAS, {
    motor: 'gemini', modelo: 'x', aoUsar: (u) => usos.push(u),
    pergunta: falso({ relevante: true, trecho: 'a escola pública precisa de merenda de qualidade todos os dias para cada criança deste país.', temas: ['educacao'], motivo: '' }),
  });
  assert.equal(r.tipo, 'citacao');
  assert.equal(usos.length, 1);
  assert.equal(usos[0].entrada, 100);
});

test('analisar: trecho não literal gera segunda tentativa e dois avisos de uso', async () => {
  const usos = [];
  const r = await analisar(FALA, TEMAS, {
    motor: 'gemini', modelo: 'x', aoUsar: (u) => usos.push(u),
    pergunta: falso(
      { relevante: true, trecho: 'a escola precisa de merenda boa', temas: ['educacao'], motivo: '' },
      { relevante: true, trecho: 'a escola pública precisa de merenda de qualidade todos os dias para cada criança deste país.', temas: ['educacao'], motivo: '' },
    ),
  });
  assert.equal(r.tipo, 'citacao');
  assert.equal(usos.length, 2);
});

test('analisar: palavras-chave não chama a IA nem avisa uso', async () => {
  const usos = [];
  await analisar(FALA, TEMAS, { motor: 'palavras-chave', aoUsar: (u) => usos.push(u), pergunta: () => assert.fail('chamou a IA') });
  assert.equal(usos.length, 0);
});
