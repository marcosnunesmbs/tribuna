import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analisar, temasDoPrompt } from './selecao.mjs';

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

test('temasDoPrompt: sem filtro de tema, todos os ativos; com filtro, só os ativos do filtro', () => {
  const ativos = [{ slug: 'saude' }, { slug: 'educacao' }, { slug: 'pl-0000-2026' }];
  const base = { parlamentares: [], de: '2026-01-01', ate: '2026-01-31' };
  assert.equal(temasDoPrompt(ativos, null), ativos);
  assert.equal(temasDoPrompt(ativos, { ...base, temas: [] }), ativos);
  assert.deepEqual(temasDoPrompt(ativos, { ...base, temas: [{ slug: 'pl-0000-2026' }, { slug: 'desativado' }] }), [{ slug: 'pl-0000-2026' }]);
});

test('analisar: tema fora da lista do pedido não é aceito', async () => {
  const resposta = { relevante: true, trecho: FALA.transcricao.slice(20), temas: ['educacao', 'saude'], motivo: 'x' };
  const r = await analisar(FALA, TEMAS, { motor: 'gemini', modelo: 'teste', pergunta: falso(resposta) });
  assert.equal(r.tipo, 'citacao');
  assert.deepEqual(r.temas, ['educacao']);
});
