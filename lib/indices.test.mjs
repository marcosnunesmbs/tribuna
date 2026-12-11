import assert from 'node:assert/strict';
import test from 'node:test';
import { contarPorParlamentar, contarPorPartido, contarPorTema, faixaDaNuvem, temasEmAlta } from './indices.mjs';

test('contarPorParlamentar: separa as Casas pelo id oficial', () => {
  const m = contarPorParlamentar([
    { casa: 'camara', parlamentarId: '10' },
    { casa: 'camara', parlamentarId: '10' },
    { casa: 'senado', parlamentarId: '10' },
  ]);
  assert.equal(m.get('camara:10'), 2);
  assert.equal(m.get('senado:10'), 1);
});

test('contarPorTema: conta cada tema da citação uma vez', () => {
  const m = contarPorTema([{ temas: ['saude', 'educacao'] }, { temas: ['saude', 'saude'] }, { temas: [] }]);
  assert.equal(m.get('saude'), 2);
  assert.equal(m.get('educacao'), 1);
  assert.equal(m.size, 2);
});

test('faixaDaNuvem: menor 0, maior 3, escala logarítmica', () => {
  assert.equal(faixaDaNuvem(2, 2, 40), 0);
  assert.equal(faixaDaNuvem(40, 2, 40), 3);
  assert.equal(faixaDaNuvem(9, 2, 40), 2); // no meio do log, não no meio linear
  assert.equal(faixaDaNuvem(5, 5, 5), 1);
});

test('temasEmAlta: só o período, mais citados primeiro; sem nada recente usa todas', () => {
  const DIA = 24 * 60 * 60 * 1000;
  const agora = 100 * DIA;
  const c = (temas, diasAtras) => ({ temas, publicadaEm: agora - diasAtras * DIA });
  const lista = [c(['saude'], 1), c(['saude', 'educacao'], 2), c(['cultura'], 40), c(['educacao'], 3)];
  assert.deepEqual(temasEmAlta(lista, agora), [['educacao', 2], ['saude', 2]]);
  assert.deepEqual(temasEmAlta([c(['cultura'], 40)], agora), [['cultura', 1]]);
  assert.equal(temasEmAlta(lista, agora, { limite: 1 }).length, 1);
});

test('contarPorPartido: citações e parlamentares por sigla da fala, em ordem', () => {
  assert.deepEqual(contarPorPartido([
    { partido: 'PT', casa: 'camara', parlamentarId: '1' },
    { partido: 'PT', casa: 'camara', parlamentarId: '1' },
    { partido: 'PT', casa: 'senado', parlamentarId: '1' },
    { partido: 'MDB', casa: 'camara', parlamentarId: '2' },
    { partido: '', casa: 'camara', parlamentarId: '3' },
  ]), [
    { sigla: 'MDB', citacoes: 1, parlamentares: 1 },
    { sigla: 'PT', citacoes: 3, parlamentares: 2 },
  ]);
});
