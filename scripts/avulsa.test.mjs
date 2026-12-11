import { test } from 'node:test';
import assert from 'node:assert/strict';
import { condicaoElegiveis, diasDoPeriodo, estimarCusto, resumoFiltros, validarFiltros } from './avulsa.mjs';

// Cadastro fictício.
const CADASTRO = {
  parlamentaresAtivos: [
    { id: 1, nome: 'João Exemplo', casa: 'camara', id_oficial: '900001' },
    { id: 2, nome: 'Maria Fictícia', casa: 'senado', id_oficial: '9002' },
  ],
  temasAtivos: [
    { id: 10, slug: 'saude', nome: 'Saúde' },
    { id: 11, slug: 'pl-0000-2026', nome: 'PL 0000/2026' },
  ],
};
const periodo = { de: '2026-02-01', ate: '2026-03-31' };

test('diasDoPeriodo conta os dois extremos', () => {
  assert.equal(diasDoPeriodo('2026-01-01', '2026-01-01'), 1);
  assert.equal(diasDoPeriodo('2026-02-01', '2026-03-31'), 59);
  assert.equal(diasDoPeriodo('2026-01-31', '2026-01-01'), -29);
  assert.equal(diasDoPeriodo('2026-02-30', '2026-03-01'), null);
});

test('validarFiltros: exige ao menos um filtro', () => {
  const r = validarFiltros({ ...periodo }, CADASTRO);
  assert.equal(r.ok, false);
  assert.match(r.erro, /ao menos um parlamentar ou um tema/);
});

test('validarFiltros: datas inválidas, invertidas e período longo', () => {
  assert.match(validarFiltros({ temas: 'saude', de: '', ate: '2026-01-01' }, CADASTRO).erro, /datas/);
  assert.match(validarFiltros({ temas: 'saude', de: '2026-02-31', ate: '2026-03-01' }, CADASTRO).erro, /datas/);
  assert.match(validarFiltros({ temas: 'saude', de: '2026-03-01', ate: '2026-02-01' }, CADASTRO).erro, /depois/);
  assert.match(validarFiltros({ temas: 'saude', de: '2025-01-01', ate: '2026-01-01' }, CADASTRO).erro, /366 dias; o máximo é 365/);
  assert.equal(validarFiltros({ temas: 'saude', de: '2025-01-02', ate: '2026-01-01' }, CADASTRO).ok, true);
});

test('validarFiltros: parlamentar e tema inexistentes ou desativados', () => {
  assert.match(validarFiltros({ parlamentares: ['99'], ...periodo }, CADASTRO).erro, /Parlamentar .*: 99/);
  assert.match(validarFiltros({ parlamentares: 'camara:1', ...periodo }, CADASTRO).erro, /camara:1/);
  assert.match(validarFiltros({ temas: ['economia'], ...periodo }, CADASTRO).erro, /Tema .*: economia/);
});

test('validarFiltros: aceita id interno, casa:id_oficial, lista com vírgula e remove repetidos', () => {
  const r = validarFiltros({ parlamentares: '1, SENADO:9002, camara:900001', temas: ['pl-0000-2026'], ...periodo }, CADASTRO);
  assert.equal(r.ok, true);
  assert.deepEqual(r.filtros, {
    parlamentares: [{ id: 1, nome: 'João Exemplo' }, { id: 2, nome: 'Maria Fictícia' }],
    temas: [{ id: 11, slug: 'pl-0000-2026', nome: 'PL 0000/2026' }],
    ...periodo,
  });
});

const F = (p, t) => ({
  parlamentares: p.map((id) => ({ id, nome: `P${id}` })),
  temas: t.map((slug, i) => ({ id: i + 1, slug, nome: slug })),
  ...periodo,
});

test('condicaoElegiveis: só parlamentar → só nunca analisadas, sem citação', () => {
  const { sql, params } = condicaoElegiveis(F([1, 2], []));
  assert.match(sql, /NOT EXISTS \(SELECT 1 FROM citacoes c WHERE c\.fala_id = f\.id\)/);
  assert.match(sql, /f\.parlamentar_id IN \(\?, \?\)/);
  assert.match(sql, /f\.analisada_em IS NULL/);
  assert.deepEqual(params, ['2026-02-01', '2026-03-31', 1, 2]);
});

test('condicaoElegiveis: só tema → todos os parlamentares, inclusive analisadas sem citação', () => {
  const { sql, params } = condicaoElegiveis(F([], ['saude']));
  assert.doesNotMatch(sql, /parlamentar_id/);
  assert.doesNotMatch(sql, /analisada_em/);
  assert.match(sql, /NOT EXISTS/);
  assert.match(sql, /f\.data >= \? AND f\.data < DATE_ADD\(\?, INTERVAL 1 DAY\)/);
  assert.deepEqual(params, ['2026-02-01', '2026-03-31']);
});

test('condicaoElegiveis: parlamentar e tema → desses parlamentares, inclusive analisadas sem citação', () => {
  const { sql, params } = condicaoElegiveis(F([7], ['saude']));
  assert.match(sql, /f\.parlamentar_id IN \(\?\)/);
  assert.doesNotMatch(sql, /analisada_em/);
  assert.deepEqual(params, ['2026-02-01', '2026-03-31', 7]);
});

const PRECO = { entrada: 1 / 1e6, cache: 1 / 1e6, saida: 2 / 1e6, raciocinio: 2 / 1e6, faixas: [] };

test('estimarCusto: entrada por caracteres/4 e saída fixa por fala', () => {
  // 2 falas, 8.000 caracteres de transcrição + 2 × 2.000 fixos = 12.000 / 4 = 3.000 tokens (1.500 por fala).
  const c = estimarCusto({ motor: 'gemini', falas: 2, caracteres: 8000, caracteresFixos: 2000, precos: { catalogo: PRECO } });
  assert.ok(Math.abs(c - (3000 * 1e-6 + 600 * 2e-6)) < 1e-12);
});

test('estimarCusto: manual tem prioridade, sem preço é null, palavras-chave e zero falas custam 0', () => {
  const manual = { ...PRECO, entrada: 10 / 1e6 };
  const base = { motor: 'gemini', falas: 1, caracteres: 4000, caracteresFixos: 0 };
  assert.ok(Math.abs(estimarCusto({ ...base, precos: { manual, catalogo: PRECO } }) - (1000 * 10e-6 + 300 * 2e-6)) < 1e-12);
  assert.equal(estimarCusto({ ...base, precos: {} }), null);
  assert.equal(estimarCusto({ ...base, motor: 'palavras-chave', precos: {} }), 0);
  assert.equal(estimarCusto({ ...base, falas: 0, precos: {} }), 0);
});

test('resumoFiltros', () => {
  assert.equal(resumoFiltros(F([1], ['saude'])), 'P1 · tema saude · 01/02/2026 a 31/03/2026');
  assert.equal(resumoFiltros(F([1, 2], ['a', 'b'])), '2 parlamentares · 2 temas · 01/02/2026 a 31/03/2026');
  assert.equal(resumoFiltros(null), '');
});
