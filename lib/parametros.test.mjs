import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAMANHO_TEXTO, validarValor, valorDe } from './parametros.mjs';

const dias = { nome: 'Dias', tipo: 'numero', minimo: 1, maximo: 365 };

test('número: inteiro dentro dos limites', () => {
  assert.deepEqual(validarValor(dias, ' 7 '), { ok: true, valor: '7' });
  assert.deepEqual(validarValor(dias, '365'), { ok: true, valor: '365' });
  for (const v of ['', '0', '366', '1.5', 'abc', null]) assert.equal(validarValor(dias, v).ok, false, String(v));
  assert.deepEqual(validarValor({ nome: 'N', tipo: 'numero', minimo: null, maximo: null }, '-3'), { ok: true, valor: '-3' });
});

test('booleano: caixa marcada ou não', () => {
  const b = { nome: 'B', tipo: 'booleano', minimo: null, maximo: null };
  assert.deepEqual(validarValor(b, 'on'), { ok: true, valor: 'true' });
  assert.deepEqual(validarValor(b, null), { ok: true, valor: 'false' });
});

test('texto: limite de tamanho', () => {
  const t = { nome: 'T', tipo: 'texto', minimo: null, maximo: null };
  assert.deepEqual(validarValor(t, '  oi '), { ok: true, valor: 'oi' });
  assert.equal(validarValor(t, 'x'.repeat(TAMANHO_TEXTO + 1)).ok, false);
});

test('valorDe: converte no tipo e volta ao padrão se o guardado for inválido', () => {
  assert.equal(valorDe({ ...dias, valor: '3', padrao: '14' }), 3);
  assert.equal(valorDe({ ...dias, valor: '999', padrao: '14' }), 14);
  assert.equal(valorDe({ nome: 'B', tipo: 'booleano', minimo: null, maximo: null, valor: 'true', padrao: 'false' }), true);
});
