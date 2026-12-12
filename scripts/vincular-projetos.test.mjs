import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferirVinculo, montarPromptVinculo, vincularCitacoes } from './vincular-projetos.mjs';

const PROJETOS = [{ slug: 'pec-26-2026', sigla: 'PEC', numero: 26, ano: 2026, apelido: 'PEC do exemplo', resumo: null, ementa: 'Muda o teto.' }];

test('montarPromptVinculo: projetos, citações numeradas, parágrafo só quando difere do trecho', () => {
  const p = montarPromptVinculo([
    { chave: '1', parlamentar: 'Ana Ficticia', data: '01/12/2026', trecho: 'T1', contexto: 'Antes. T1 Depois.' },
    { chave: '2', parlamentar: 'Beto Ficticio', data: '02/12/2026', trecho: 'T2', contexto: 'T2' },
  ], PROJETOS);
  assert.match(p, /- pec-26-2026: PEC 26\/2026 \("PEC do exemplo"\)\n {2}Ementa: Muda o teto\./);
  assert.match(p, /\[1\] Ana Ficticia, 01\/12\/2026\nTrecho: «T1»\nParágrafo: «Antes\. T1 Depois\.»/);
  assert.match(p, /\[2\] Beto Ficticio, 02\/12\/2026\nTrecho: «T2»\n\n|\[2\] Beto Ficticio, 02\/12\/2026\nTrecho: «T2»$/m);
  assert.doesNotMatch(p, /Parágrafo: «T2»/);
});

test('conferirVinculo: só citações pedidas e projetos da lista', () => {
  const m = conferirVinculo({ itens: [
    { citacao: '[1]', projetos: ['pec-26-2026', 'inventado'] },
    { citacao: '9', projetos: ['pec-26-2026'] },
    { citacao: '2', projetos: [] },
  ] }, ['1', '2'], ['pec-26-2026']);
  assert.deepEqual([...m], [['1', ['pec-26-2026']], ['2', []]]);
  assert.equal(conferirVinculo(null, ['1'], []).size, 0);
});

test('vincularCitacoes: liga pela IA e pelo texto, marca conferidas, só acrescenta', async () => {
  const consultas = [];
  const db = {
    query: async (sql, valores) => {
      consultas.push([sql, valores]);
      if (sql.includes('FROM projetos p WHERE p.acompanhar')) return [[{ id: 7, sigla: 'PEC', numero: 26, ano: 2026, apelido: null, resumo: null, ementa: null }]];
      if (sql.includes("c.status = 'publicada'")) {
        return [[
          { id: 'a', trecho: 'Sobre a PEC 26, voto contra.', contexto: '', parlamentar: 'Ana Ficticia', data: '01/12/2026' },
          { id: 'b', trecho: 'Essa proposta corta o teto.', contexto: '', parlamentar: 'Beto Ficticio', data: '02/12/2026' },
          { id: 'c', trecho: 'Bom dia.', contexto: '', parlamentar: 'Caio Ficticio', data: '03/12/2026' },
        ]];
      }
      if (sql.startsWith('INSERT IGNORE INTO citacao_projetos')) return [{ affectedRows: 1 }];
      return [[]];
    },
    execute: async () => [[]],
  };
  const pergunta = async () => ({ resposta: { itens: [{ citacao: '2', projetos: ['pec-26-2026'] }] }, uso: null });
  const r = await vincularCitacoes(db, { motor: 'openrouter', modelo: 'x', pergunta });
  assert.deepEqual(r.vinculos, [{ citacao: 'a', projeto: 7 }, { citacao: 'b', projeto: 7 }]);
  assert.equal(r.conferidas, 3);
  assert.equal(consultas.filter(([s]) => s.startsWith('UPDATE citacoes SET projetos_conferidos_em')).length, 3);
  assert.equal(consultas.some(([s]) => s.startsWith('DELETE')), false);
});
