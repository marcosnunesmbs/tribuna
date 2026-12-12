import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ESQUEMA_PROJETO, classificarPorPalavras, conferirClassificacao, lerPalavras, montarPromptProjeto, slugTema,
} from './projetos-ia.mjs';
import { guardaVotos } from './votacoes.mjs';
import { paraGemini } from './ia.mjs';

const ATIVOS = [
  { slug: 'saude', nome: 'Saúde', descricao: 'SUS e planos', palavrasChave: ['SUS', 'plano de saúde'] },
  { slug: 'educacao', nome: 'Educação', palavrasChave: ['escola', 'ensino'] },
];
const TODOS = ['saude', 'educacao', 'seguranca-publica']; // seguranca-publica inativo

test('slugTema', () => {
  assert.equal(slugTema('Economia Digital'), 'economia-digital');
  assert.equal(slugTema('  Segurança  pública! '), 'seguranca-publica');
});

test('montarPromptProjeto: temas com descrição e palavras, projeto e ementa', () => {
  const p = montarPromptProjeto({ sigla: 'PL', numero: 10, ano: 2026, apelido: 'Lei Exemplo', ementa: 'Dispõe sobre escolas.' }, ATIVOS);
  assert.match(p, /- saude: Saúde\n {2}Descrição: SUS e planos\n {2}Palavras-chave: SUS, plano de saúde/);
  assert.match(p, /PL 10\/2026 \("Lei Exemplo"\)/);
  assert.match(p, /<<<EMENTA\nDispõe sobre escolas\.\nEMENTA>>>/);
});

test('conferirClassificacao: só slugs ativos, sem repetir, até 3', () => {
  const r = conferirClassificacao({ temas: ['saude', 'inventado', 'saude', 'educacao', 'seguranca-publica'], temaNovo: { sugerir: false }, motivo: ' ok ' }, ATIVOS, TODOS);
  assert.deepEqual(r, { temas: ['saude', 'educacao'], temaNovo: null, motivo: 'ok' });
});

test('conferirClassificacao: tema novo', () => {
  const r = conferirClassificacao({
    temas: [], motivo: 'm',
    temaNovo: { sugerir: true, nome: 'Economia digital', descricao: 'Plataformas.', palavrasChave: ['big techs', 'plataformas', 'big techs', ''] },
  }, ATIVOS, TODOS);
  assert.deepEqual(r.temaNovo, { nome: 'Economia digital', slug: 'economia-digital', descricao: 'Plataformas.', palavrasChave: ['big techs', 'plataformas'] });
});

test('conferirClassificacao: tema novo que já existe', () => {
  const ativo = conferirClassificacao({ temas: [], temaNovo: { sugerir: true, nome: 'Saúde', descricao: '', palavrasChave: ['x'] } }, ATIVOS, TODOS);
  assert.deepEqual([ativo.temas, ativo.temaNovo], [['saude'], null]);
  const inativo = conferirClassificacao({ temas: [], temaNovo: { sugerir: true, nome: 'Segurança pública', descricao: '', palavrasChave: ['x'] } }, ATIVOS, TODOS);
  assert.deepEqual([inativo.temas, inativo.temaNovo], [[], null]);
});

test('conferirClassificacao: tema novo sem palavras-chave ou resposta torta', () => {
  assert.equal(conferirClassificacao({ temaNovo: { sugerir: true, nome: 'X', palavrasChave: [] } }, ATIVOS, TODOS).temaNovo, null);
  assert.deepEqual(conferirClassificacao(null, ATIVOS, TODOS), { temas: [], temaNovo: null, motivo: '' });
});

test('classificarPorPalavras: ementa e apelido, sem tema novo', () => {
  const r = classificarPorPalavras({ sigla: 'PL', numero: 1, ano: 2026, apelido: null, ementa: 'Altera regras do SUS e do ensino médio.' }, ATIVOS);
  assert.deepEqual(r.temas, ['saude', 'educacao']);
  assert.equal(r.temaNovo, null);
});

test('lerPalavras', () => {
  assert.deepEqual(lerPalavras('a, b;c\n a \n\n'), ['a', 'b', 'c']);
});

test('guardaVotos: só principal, redação final e a classificar', () => {
  assert.deepEqual(['principal', 'redacao_final', 'a_classificar', 'destaque', 'procedimento'].map(guardaVotos), [true, true, true, false, false]);
});

test('paraGemini: tipos em maiúsculas e sem additionalProperties', () => {
  const g = paraGemini(ESQUEMA_PROJETO.json);
  assert.equal(g.type, 'OBJECT');
  assert.equal(g.properties.temas.items.type, 'STRING');
  assert.equal(g.properties.temaNovo.properties.sugerir.type, 'BOOLEAN');
  assert.deepEqual(g.propertyOrdering, ['temas', 'temaNovo', 'motivo']);
  assert.equal('additionalProperties' in g.properties.temaNovo, false);
});

test('projetosPorTexto: número ou apelido no trecho ou no parágrafo', async () => {
  const { projetosPorTexto } = await import('./selecao.mjs');
  const projetos = [{ slug: 'pec-26-2026', sigla: 'PEC', numero: 26, ano: 2026, apelido: 'PEC do exemplo fiscal' },
    { slug: 'pl-7-2026', sigla: 'PL', numero: 7, ano: 2026, apelido: null }];
  assert.deepEqual(projetosPorTexto({ trecho: 'Votarei contra.', contexto: 'Sobre a PEC nº 26, votarei contra.' }, projetos), ['pec-26-2026']);
  assert.deepEqual(projetosPorTexto({ trecho: 'A PEC do exemplo fiscal é ruim.', contexto: '' }, projetos), ['pec-26-2026']);
  assert.deepEqual(projetosPorTexto({ trecho: 'O PL 7/2025 é outro.', contexto: '' }, projetos), []);
});
