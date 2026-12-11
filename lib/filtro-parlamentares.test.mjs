import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contarPartidos, filtrar, lerFiltros, urlFiltros } from './filtro-parlamentares.mjs';

const lista = [
  { casa: 'camara', id: 1, nome: 'Ana Ficticia', partido: 'UNIÃO', uf: 'SP' },
  { casa: 'camara', id: 2, nome: 'Bruno Exemplo', partido: 'PL', uf: 'RJ' },
  { casa: 'senado', id: 3, nome: 'Carla Modelo', nomeCompleto: 'Carla Joana Modelo', partido: 'PL', uf: 'SP' },
  { casa: 'senado', id: 4, nome: 'Davi Teste', partido: 'S/Partido', uf: 'DF' },
];

test('lerFiltros ignora nome curto e normaliza partido, UF e casa', () => {
  assert.deepEqual(lerFiltros({ busca: 'an', partido: 'pl', uf: 'sp', casa: 'outra' }),
    { nome: '', partido: 'PL', uf: 'SP', casa: '', digitado: 'an', ativo: true });
  assert.equal(lerFiltros({}).ativo, false);
  assert.equal(lerFiltros({ busca: 'an' }).ativo, false);
  assert.equal(lerFiltros({ casa: 'senado' }).ativo, true);
});

test('filtrar só pelo partido traz todos dele, sem nome', () => {
  assert.deepEqual(filtrar(lista, lerFiltros({ partido: 'PL' })).map((p) => p.id), [2, 3]);
});

test('partido compara sem acento', () => {
  assert.deepEqual(filtrar(lista, lerFiltros({ partido: 'uniao' })).map((p) => p.id), [1]);
});

test('combina partido, UF, casa e nome (inclusive o nome completo)', () => {
  assert.deepEqual(filtrar(lista, lerFiltros({ partido: 'PL', uf: 'SP' })).map((p) => p.id), [3]);
  assert.deepEqual(filtrar(lista, lerFiltros({ casa: 'senado' })).map((p) => p.id), [3, 4]);
  assert.deepEqual(filtrar(lista, lerFiltros({ busca: 'joana' })).map((p) => p.id), [3]);
});

test('contarPartidos junta listas, conta e ordena', () => {
  assert.deepEqual(contarPartidos(lista, [{ partido: 'Uniao' }, { partido: '' }]), [
    { sigla: 'PL', total: 2 }, { sigla: 'S/Partido', total: 1 }, { sigla: 'UNIÃO', total: 2 },
  ]);
});

test('urlFiltros omite os vazios e mantém o texto digitado', () => {
  assert.equal(urlFiltros(lerFiltros({})), '/admin/parlamentares');
  assert.equal(urlFiltros(lerFiltros({ busca: 'an', partido: 'PL' })), '/admin/parlamentares?busca=an&partido=PL');
  assert.equal(urlFiltros(lerFiltros({ partido: 'S/Partido', casa: 'senado' })),
    '/admin/parlamentares?partido=S%2FPARTIDO&casa=senado');
});
