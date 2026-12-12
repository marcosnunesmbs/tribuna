import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fatiar, misturar, quantasMostrar } from './feed.mjs';

const cit = (id, data) => ({ id, data });

test('resultado de hoje vem antes das citações de ontem', () => {
  const p = misturar([cit('a', '2026-12-10T15:00'), cit('b', '2026-12-10T09:00')], [{ id: 'r', data: '2026-12-11T20:00' }]);
  assert.deepEqual(p.map((x) => `${x.tipo}:${x.item.id}`), ['resultado:r', 'citacao:a', 'citacao:b']);
});

test('intercala pela data e, no empate, o resultado primeiro', () => {
  const p = misturar([cit('a', '2026-12-11T10:00'), cit('b', '2026-12-09T10:00')],
    [{ id: 'r1', data: '2026-12-10T00:00' }, { id: 'r2', data: '2026-12-11T10:00' }]);
  assert.deepEqual(p.map((x) => x.item.id), ['r2', 'a', 'r1', 'b']);
});

test('resultado conta como publicação no corte de 5', () => {
  const c = [1, 2, 3, 4].map((n) => cit(`c${n}`, `2026-12-0${n}T10:00`)).reverse();
  const r = [{ id: 'r1', data: '2026-12-05T10:00' }, { id: 'r2', data: '2026-12-02T12:00' }];
  const { visiveis, temMais } = fatiar(misturar(c, r), quantasMostrar(undefined));
  assert.deepEqual(visiveis.map((x) => x.item.id), ['r1', 'c4', 'c3', 'r2', 'c2']);
  assert.equal(temMais, true);
  assert.equal(fatiar(misturar(c, r), 10).temMais, false);
});

test('mostrar fora do limite volta a 5; arredonda para cima no lote', () => {
  assert.equal(quantasMostrar('abc'), 5);
  assert.equal(quantasMostrar('-3'), 5);
  assert.equal(quantasMostrar('7'), 10);
  assert.equal(quantasMostrar('15'), 15);
});
