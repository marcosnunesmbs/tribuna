import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadeiras, grupo, ordemDasCadeiras, passa, porPartido } from './explorador.mjs';

// Parlamentares fictícios.
/** @type {any[]} */
const VOTOS = [
  ['João Exemplo', 'PA', 'SP', 'sim', 'Sim', 1],
  ['Maria Teste', 'PA', 'SP', 'nao', 'Não', 2],
  ['Ana Modelo', 'PA', 'RJ', 'ausente', 'Ausente', 3],
  ['José Fictício', 'PB', 'SP', 'nao', 'Não', 4],
  ['Lúcia Amostra', 'PC', 'MG', 'obstrucao', 'Obstrução', 5],
  ['Pedro Simulado', 'PB', 'RJ', 'sim', 'Sim', 6],
];

test('filtros juntos, nome sem acento e sem maiúsculas', () => {
  assert.equal(passa(VOTOS[0], { q: 'joao' }), true);
  assert.equal(passa(VOTOS[4], { q: 'LUCIA' }), true);
  assert.deepEqual(VOTOS.filter((v) => passa(v, { partido: 'PA', uf: 'SP' })).map((v) => v[5]), [1, 2]);
  assert.deepEqual(VOTOS.filter((v) => passa(v, { grupo: 'outros' })).map((v) => v[5]), [5]);
  assert.equal(passa(VOTOS[3], { partido: 'PA' }, { semPartido: true }), true);
  assert.equal(grupo('obstrucao'), 'outros');
});

test('tabela por partido com orientação de federação e quanto seguiu', () => {
  const t = porPartido(VOTOS, [{ bancada: 'Fdr PA-PB', orientacao: 'Sim', partidos: ['PA', 'PB'] }]);
  const pa = t.find((p) => p.partido === 'PA');
  assert.equal(pa?.n, 3);
  assert.equal(pa?.orientacao, 'Sim');
  assert.equal(pa?.seguiu, 50); // 2 presentes, 1 votou Sim
  assert.equal(t.find((p) => p.partido === 'PC')?.seguiu, null);
  assert.equal(t[0].partido, 'PA');
});

test('hemiciclo: uma cadeira por voto, da esquerda para a direita', () => {
  for (const n of [513, 81, 7, 1]) {
    const c = cadeiras(n);
    assert.equal(c.length, n);
    assert.ok(c.every((p) => p.y >= -1e-9 && Math.hypot(p.x, p.y) <= 1 + 1e-9));
  }
  const c = cadeiras(513);
  assert.ok(c[0].x < -0.3 && c[512].x > 0.3);
});

test('ordem das cadeiras: Sim primeiro, Não por último; por partido, o mais Sim antes', () => {
  const porVoto = ordemDasCadeiras(VOTOS, 'voto').map((i) => VOTOS[i][3]);
  assert.equal(porVoto[0], 'sim');
  assert.equal(porVoto.at(-1), 'nao');
  const porPart = ordemDasCadeiras(VOTOS, 'partido').map((i) => VOTOS[i][1]);
  assert.deepEqual([...new Set(porPart)], ['PA', 'PB', 'PC']); // saldo igual (0): ordem alfabética
  const desempate = ordemDasCadeiras([...VOTOS, ['Rui Exemplo', 'PC', 'MG', 'sim', 'Sim', 7]], 'partido');
  assert.equal(VOTOS.concat([['Rui Exemplo', 'PC', 'MG', 'sim', 'Sim', 7]])[desempate[0]][1], 'PC'); // PC agora é o mais Sim
});
