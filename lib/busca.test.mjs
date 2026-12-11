import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buscar, classificar, localizar, recortar, termosDaBusca } from './busca.mjs';

const cit = (id, trecho, contexto = trecho, parlamentar = 'Ana Ficticia') => ({ id, trecho, contexto: `Antes. ${contexto} Depois.`, parlamentar });
const marcado = (texto, marcas) => marcas.map(([a, b]) => texto.slice(a, b));

test('termosDaBusca tira acento e palavras vazias, a não ser que só haja elas', () => {
  assert.deepEqual(termosDaBusca('Saúde da População'), { palavras: ['saude', 'populacao'], frase: 'saude da populacao' });
  assert.deepEqual(termosDaBusca('  de  '), { palavras: ['de'], frase: 'de' });
  assert.deepEqual(termosDaBusca(''), { palavras: [], frase: '' });
});

test('localizar marca o começo de palavra até o fim dela, no texto original', () => {
  const t = 'As empresas e a Educação; repressão não.';
  const r = localizar(t, termosDaBusca('empresa educacao presa'));
  assert.deepEqual(marcado(t, r.marcas), ['empresas', 'Educação']);
  assert.deepEqual([...r.achadas].sort(), ['educacao', 'empresa']);
});

test('frase seguida conta como frase; espalhada, não', () => {
  const q = termosDaBusca('passe livre');
  assert.equal(localizar('o Passe Livre já', q).frase, true);
  assert.equal(localizar('livre para o passe', q).frase, false);
});

test('classificar: frase, palavras espalhadas, nome e só no contexto', () => {
  const q = termosDaBusca('passe livre');
  assert.equal(classificar(cit(1, 'O passe livre volta.'), q).nivel, 0);
  assert.equal(classificar(cit(2, 'Livre de tarifa, o passe volta.'), q).nivel, 1);
  assert.equal(classificar(cit(3, 'Nada aqui.'), q), null);
  const so = classificar(cit(4, 'A greve parou tudo.', 'Sem o passe livre, A greve parou tudo.'), q);
  assert.equal(so.nivel, 3);
  assert.deepEqual(so.trecho, []);
  assert.match(so.contexto.texto, /passe livre/);
  assert.deepEqual(marcado(so.contexto.texto, so.contexto.marcas), ['passe', 'livre']);
  assert.equal(classificar(cit(5, 'O passe volta.', 'O passe volta.', 'Livre Exemplo'), q).nivel, 2);
});

test('buscar ordena por nível e mantém a data dentro do nível', () => {
  const lista = [
    cit('a', 'Greve.', 'O transporte parou. Greve.'),
    cit('b', 'O transporte público.'),
    cit('c', 'Nada.'),
    cit('d', 'Transporte de novo.'),
  ];
  assert.deepEqual(buscar(lista, 'transporte').map((r) => r.c.id), ['b', 'd', 'a']);
});

test('recortar corta em espaço, põe reticências e ajusta as marcas', () => {
  const texto = `${'palavra '.repeat(30)}ALVO ${'fim '.repeat(30)}`;
  const i = texto.indexOf('ALVO');
  const r = recortar(texto, [[i, i + 4]], i);
  assert.ok(r.texto.startsWith('… palavra'));
  assert.ok(r.texto.endsWith(' …'));
  assert.deepEqual(marcado(r.texto, r.marcas), ['ALVO']);
});
