import test from 'node:test';
import assert from 'node:assert/strict';
import { escolherTrecho, classificar, acharSessao } from './extrair.mjs';

const temas = [
  { slug: 'educacao', ativo: true, palavrasChave: ['escola', 'educação'] },
  { slug: 'seguranca', ativo: true, palavrasChave: ['pena'] },
];

test('trecho é literal e sem cabeçalho', () => {
  const t = 'A SRA. FULANA (PX - DF. Sem revisão da oradora.) - Sr. Presidente, boa tarde.\n' +
    'Nós precisamos garantir que toda escola pública tenha estrutura para receber os estudantes com dignidade. Obrigada.';
  const r = escolherTrecho(t, temas);
  assert.ok(t.includes(r.trecho));
  assert.match(r.trecho, /^Nós precisamos/);
  assert.deepEqual(r.temas, ['educacao']);
});

test('palavra-chave não casa no meio de outra', () => {
  assert.deepEqual(classificar('apenas isso', temas), []);
});

test('sem frase sobre um tema, não gera citação', () => {
  assert.equal(escolherTrecho('Presidente, voto sim.', temas), null);
});

test('acha a sessão pelo horário', () => {
  const ev = [{ id: 1, dataHoraInicio: '2026-12-03T13:32', dataHoraFim: '2026-12-03T17:59', orgaos: [{ sigla: 'PLEN' }] }];
  assert.equal(acharSessao('2026-12-03T13:52', ev).id, 1);
  assert.equal(acharSessao('2026-12-03T19:00', ev), null);
});
