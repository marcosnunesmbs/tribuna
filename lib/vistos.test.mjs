import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_VISTAS, agrupar, duracaoStory, lerVistos, marcarVisto, naJanela, separar } from './vistos.mjs';

const DIA = 24 * 60 * 60 * 1000;
const AGORA = Date.UTC(2026, 11, 9, 15); // 09/12/2026

// Parlamentares fictícios.
const item = (id, parlamentarId, parlamentar, data, diasAtras, trecho = 'x') => ({
  id, parlamentarId, casa: 'camara', parlamentar, data, publicadaEm: AGORA - diasAtras * DIA, trecho,
});

test('lerVistos: formato válido, corrompido e entradas ruins', () => {
  assert.deepEqual(lerVistos('{"c1":1,"c2":2}'), { c1: 1, c2: 2 });
  assert.deepEqual(lerVistos(null), {});
  assert.deepEqual(lerVistos(''), {});
  assert.deepEqual(lerVistos('{quebrado'), {});
  assert.deepEqual(lerVistos('[1,2]'), {});
  assert.deepEqual(lerVistos('"texto"'), {});
  assert.deepEqual(lerVistos('{"c1":1,"c2":"x","c3":null}'), { c1: 1 });
});

test('marcarVisto: acrescenta, não duplica e corta nos mais recentes', () => {
  const v = marcarVisto({}, 'c1', 10);
  assert.deepEqual(v, { c1: 10 });
  assert.equal(marcarVisto(v, 'c1', 99), v, 'já vista: mesmo objeto, guarda o primeiro instante');

  let cheio = {};
  for (let i = 0; i < MAX_VISTAS; i++) cheio[`c${i}`] = i;
  cheio = marcarVisto(cheio, 'nova', 1_000_000);
  assert.equal(Object.keys(cheio).length, MAX_VISTAS);
  assert.ok(!('c0' in cheio), 'a vista há mais tempo sai');
  assert.ok('nova' in cheio && 'c1' in cheio);
});

test('fala antiga publicada hoje é novidade; publicada há 20 dias não', () => {
  const antigaHoje = item('a', '1', 'Ana Lima', '2026-11-25T10:00', 0);
  const velha = item('b', '1', 'Ana Lima', '2026-11-18T10:00', 20);
  const { novas, vistas } = separar([antigaHoje, velha], {}, AGORA);
  assert.deepEqual(novas.map((c) => c.id), ['a']);
  assert.deepEqual(vistas, []);
  assert.equal(naJanela(AGORA - 14 * DIA, AGORA), true);
  assert.equal(naJanela(AGORA - 14 * DIA - 1, AGORA), false);
});

test('separar: vistas fora das novas, da publicação mais recente para a mais antiga', () => {
  const itens = [item('a', '1', 'Ana', '2026-12-01T10:00', 5), item('b', '1', 'Ana', '2026-12-02T10:00', 1),
    item('c', '2', 'Beto', '2026-12-03T10:00', 3)];
  const { novas, vistas } = separar(itens, { a: 1, c: 2 }, AGORA);
  assert.deepEqual(novas.map((c) => c.id), ['b']);
  assert.deepEqual(vistas.map((c) => c.id), ['c', 'a']);
});

test('agrupar: rodinha de publicação mais recente primeiro; falas da mais antiga para a mais nova', () => {
  const novas = [
    item('a3', '1', 'Ana Lima', '2026-12-05T10:00', 1),
    item('a1', '1', 'Ana Lima', '2026-12-01T10:00', 2),
    item('a2', '1', 'Ana Lima', '2026-12-03T10:00', 3),
    item('b1', '2', 'Beto Rocha', '2026-12-04T10:00', 0),
  ];
  const g = agrupar(novas);
  assert.deepEqual(g.map((x) => [x.parlamentar, x.itens.length]), [['Beto Rocha', 1], ['Ana Lima', 3]]);
  assert.deepEqual(g[1].itens.map((c) => c.id), ['a1', 'a2', 'a3']);
  assert.equal(g[0].chave, 'camara:2');
});

test('agrupar: mesmo id oficial em Casas diferentes são pessoas diferentes', () => {
  const g = agrupar([item('a', '7', 'Ana', '2026-12-01T10:00', 1), { ...item('b', '7', 'Bia', '2026-12-01T10:00', 1), casa: 'senado' }]);
  assert.equal(g.length, 2);
});

test('duracaoStory: 4 s + 1 s a cada 15 caracteres', () => {
  assert.equal(duracaoStory('x'.repeat(150)), 14_000);
  assert.equal(duracaoStory('x'.repeat(137)), 13_000);
  assert.equal(duracaoStory('x'.repeat(402)), 30_000);
  assert.equal(duracaoStory(''), 4_000);
});
