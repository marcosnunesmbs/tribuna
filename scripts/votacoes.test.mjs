import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarVoto, placar, classificar, projetoCitado, turno, quorum, slugProjeto, lerSlug,
  partidosDaOrientacao, normalizarOrientacao, orientacaoDoPartido, seguiuOrientacao,
  tituloResultado, resultadoPorExtenso,
} from './votacoes.mjs';

test('normalizarVoto: Câmara', () => {
  assert.equal(normalizarVoto('Sim'), 'sim');
  assert.equal(normalizarVoto('Não'), 'nao');
  assert.equal(normalizarVoto('Abstenção'), 'abstencao');
  assert.equal(normalizarVoto('Obstrução'), 'obstrucao');
  assert.equal(normalizarVoto('Artigo 17'), 'outro');
});

test('normalizarVoto: Senado', () => {
  for (const c of ['MIS', 'NCom', 'LP', 'AP', 'LS']) assert.equal(normalizarVoto(c), 'ausente', c);
  assert.equal(normalizarVoto('P-NRV'), 'outro');
  assert.equal(normalizarVoto('Presidente (art. 51 RISF)'), 'outro');
  assert.equal(normalizarVoto('Votou'), 'outro');
  assert.equal(normalizarVoto(''), 'outro');
});

test('placar conta cada voto normalizado', () => {
  const v = ['sim', 'sim', 'nao', 'abstencao', 'obstrucao', 'ausente', 'outro'].map((voto) => ({ voto }));
  assert.deepEqual(placar(/** @type {any} */ (v)), { sim: 2, nao: 1, abstencao: 1, obstrucao: 1, outros: 1, ausentes: 1 });
});

test('classificar: frases reais da Câmara', () => {
  const casos = {
    'Aprovada a Redação Final.': 'redacao_final',
    'Aprovada a emenda de redação.': 'redacao_final',
    'Aprovado o Requerimento de Urgência (Art. 155 do RICD).': 'procedimento',
    'Rejeitado o Requerimento de retirada de pauta.': 'procedimento',
    'Aprovado o Requerimento de adiamento da votação por duas sessões.': 'procedimento',
    'Rejeitado o Requerimento de encerramento da discussão.': 'procedimento',
    'Mantido o texto. Rejeitado o DTQ nº 3.': 'destaque',
    'Rejeitada a Emenda nº 12, objeto de destaque.': 'destaque',
    'Aprovada a Emenda nº 4.': 'destaque',
    'Rejeitada a Emenda do Senado nº 2.': 'destaque',
    'Aprovadas as Emendas do Senado Federal ao Projeto de Lei nº 1.234, de 2026.': 'principal',
    'Aprovada a Emenda do Senado Federal ao Projeto de Lei nº 1.234, de 2026.': 'principal',
    'Aprovada a Proposta de Emenda à Constituição nº 26, de 2026, em primeiro turno.': 'principal',
    'Aprovado o Projeto de Lei nº 6.155, de 2026. Ressalvados os destaques.': 'principal',
    'Aprovada a Subemenda Substitutiva Global ao Projeto de Lei nº 10, de 2026, ressalvados os destaques.': 'principal',
    'Aprovado o Substitutivo da Comissão Especial.': 'principal',
    'Aprovada, em primeiro turno, a Proposta de Emenda à Constituição nº 26, de 2026.': 'principal',
    'Alteração do Regime de Tramitação desta proposição em virtude da Aprovação do REQ 4638/2026.': 'procedimento',
    'Encerrada a votação.': 'a_classificar',
    '': 'a_classificar',
  };
  for (const [frase, tipo] of Object.entries(casos)) assert.equal(classificar(frase), tipo, frase);
});

test('classificar: frases do Senado', () => {
  assert.equal(classificar('Votação nominal do Projeto de Lei nº 12, de 2026, nos termos do parecer.'), 'principal');
  assert.equal(classificar('Votação nominal da Proposta de Emenda à Constituição nº 26, de 2026, em segundo turno.'), 'principal');
  assert.equal(classificar('Votação nominal da Emenda nº 1 (Substitutivo), nos termos do parecer.'), 'principal');
  assert.equal(classificar('Votação nominal do Requerimento nº 300, de 2026.'), 'procedimento');
  assert.equal(classificar('Votação nominal da Emenda nº 16 ao Projeto de Lei nº 6.461, de 2019.'), 'destaque');
  assert.equal(classificar('Votação nominal da Proposta de Emenda à Constituição nº 26, de 2026, nos termos do parecer da Comissão Diretora (2º Turno).'), 'principal');
  assert.equal(classificar('Votação nominal do Requerimento nº 301, de 2026, de calendário especial para a PEC nº 26, de 2026.'), 'procedimento');
});

test('projetoCitado: por extenso e por sigla', () => {
  assert.deepEqual(projetoCitado('Aprovada a Proposta de Emenda à Constituição nº 26, de 2026, em primeiro turno.'),
    { sigla: 'PEC', numero: 26, ano: 2026 });
  assert.deepEqual(projetoCitado('Aprovado o Projeto de Lei Complementar nº 108, de 2026.'), { sigla: 'PLP', numero: 108, ano: 2026 });
  assert.deepEqual(projetoCitado('Aprovado o Projeto de Lei nº 6.155, de 2026.'), { sigla: 'PL', numero: 6155, ano: 2026 });
  assert.deepEqual(projetoCitado('Destaque ao PL 6155/2026'), { sigla: 'PL', numero: 6155, ano: 2026 });
  assert.deepEqual(projetoCitado('Votação da PEC nº 26/2026'), { sigla: 'PEC', numero: 26, ano: 2026 });
  assert.deepEqual(projetoCitado('...quebra de interstício para apreciação do segundo turno da PEC 26, de 2026.'), { sigla: 'PEC', numero: 26, ano: 2026 });
  assert.equal(projetoCitado('Aprovado o Requerimento de Urgência.'), null);
});

test('projetoCitado: projeto apensado citado na descrição de outro', () => {
  // A votação fica registrada na proposição principal (prefixo do id), mas a descrição cita a apensada.
  assert.deepEqual(
    projetoCitado('Aprovada a Proposta de Emenda à Constituição nº 31, de 2026 (apensada à PEC 400/2019), em segundo turno.'),
    { sigla: 'PEC', numero: 31, ano: 2026 },
  );
});

test('turno e quórum', () => {
  assert.equal(turno('Aprovada ..., em primeiro turno.'), 1);
  assert.equal(turno('Aprovada ..., em 2º turno.'), 2);
  assert.equal(turno('Votação nominal da PEC nº 26, de 2026 (2º Turno).'), 2);
  assert.equal(turno('Aprovado o Projeto de Lei.'), null);
  assert.equal(quorum('PEC', 'camara'), 308);
  assert.equal(quorum('PEC', 'senado'), 49);
  assert.equal(quorum('PLP', 'camara'), 257);
  assert.equal(quorum('PLP', 'senado'), 41);
  assert.equal(quorum('PL', 'camara'), null);
});

test('slug do projeto', () => {
  assert.equal(slugProjeto({ sigla: 'PEC', numero: 26, ano: 2026 }), 'pec-26-2026');
  assert.deepEqual(lerSlug('pec-26-2026'), { sigla: 'PEC', numero: 26, ano: 2026, canonico: true });
  assert.deepEqual(lerSlug('PEC-26-2026'), { sigla: 'PEC', numero: 26, ano: 2026, canonico: false });
  assert.equal(lerSlug('pec-26'), null);
  assert.equal(lerSlug('../x'), null);
});

const BLOCOS = [
  { nome: 'UNIÃO, PP, PSD, REPUBLICANOS, MDB, Federação PSDB CIDADANIA, PODE' },
  { nome: 'PSB, PDT' },
];

test('partidosDaOrientacao', () => {
  assert.deepEqual(partidosDaOrientacao('PL', BLOCOS), ['PL']);
  assert.deepEqual(partidosDaOrientacao('Fdr PT-PCdoB-PV', BLOCOS), ['PT', 'PCdoB', 'PV']);
  assert.deepEqual(partidosDaOrientacao('Bl UniPpPsdRepMdbPsdCidPod', BLOCOS),
    ['UNIÃO', 'PP', 'PSD', 'REPUBLICANOS', 'MDB', 'PSDB', 'CIDADANIA', 'PODE']);
  assert.deepEqual(partidosDaOrientacao('Bl UniPpPsd...', BLOCOS).slice(0, 3), ['UNIÃO', 'PP', 'PSD']);
  assert.deepEqual(partidosDaOrientacao('Bl PsbPdt', BLOCOS), ['PSB', 'PDT']);
  assert.deepEqual(partidosDaOrientacao('Bl Xyz', BLOCOS), []);
  assert.deepEqual(partidosDaOrientacao('Governo', BLOCOS), []);
  assert.deepEqual(partidosDaOrientacao('Oposição', BLOCOS), []);
  assert.deepEqual(partidosDaOrientacao('Maioria', BLOCOS), []);
});

test('orientação do partido e se o voto seguiu', () => {
  const o = [
    { bancada: 'Bl UniPp', orientacao: 'Sim', partidos: ['UNIÃO', 'PP'] },
    { bancada: 'PP', orientacao: 'Não', partidos: ['PP'] },
    { bancada: 'PSOL', orientacao: normalizarOrientacao(''), partidos: ['PSOL'] },
  ];
  assert.equal(orientacaoDoPartido('PP', o), 'Não');
  assert.equal(orientacaoDoPartido('UNIÃO', o), 'Sim');
  assert.equal(orientacaoDoPartido('PSOL', o), 'Liberou');
  assert.equal(orientacaoDoPartido('NOVO', o), null);
  assert.equal(seguiuOrientacao('sim', 'Sim'), true);
  assert.equal(seguiuOrientacao('nao', 'Sim'), false);
  assert.equal(seguiuOrientacao('ausente', 'Não'), false);
  assert.equal(seguiuOrientacao('sim', 'Liberou'), null);
  assert.equal(seguiuOrientacao('sim', null), null);
});

test('tituloResultado', () => {
  const base = { sigla: 'PEC', numero: 26, ano: 2026 };
  assert.equal(tituloResultado({ ...base, casa: 'camara', aprovada: true, apelido: 'PEC do ajuste fiscal', turno: 1 }),
    'Câmara aprova a PEC do ajuste fiscal em 1º turno');
  assert.equal(tituloResultado({ ...base, casa: 'senado', aprovada: false }), 'Senado rejeita a PEC 26/2026');
  assert.equal(tituloResultado({ sigla: 'PL', numero: 10, ano: 2026, casa: 'camara', aprovada: true, apelido: 'Marco das ferrovias' }),
    'Câmara aprova o Marco das ferrovias');
  assert.equal(tituloResultado({ sigla: 'PL', numero: 10, ano: 2026, casa: 'camara', aprovada: true, apelido: 'Desenrola' }),
    'Câmara aprova “Desenrola”');
  assert.equal(tituloResultado({ sigla: 'PL', numero: 10, ano: 2026, casa: 'senado', aprovada: true }), 'Senado aprova o PL 10/2026');
  assert.equal(tituloResultado({ sigla: 'PL', numero: 10, ano: 2026, casa: 'senado', aprovada: null }),
    'Senado conclui a votação de PL 10/2026');
});

test('resultadoPorExtenso concorda com a sigla', () => {
  assert.equal(resultadoPorExtenso('PEC', true), 'aprovada');
  assert.equal(resultadoPorExtenso('PL', false), 'rejeitado');
  assert.equal(resultadoPorExtenso('PL', null), 'votado');
});

test('apensação: votações do dia sem projeto citado seguem o projeto citado na principal', async () => {
  const { seguirApensacao } = await import('./coleta-votacoes.mjs');
  const base = { casa: 'camara', nominal: false, secreta: false, totais: null, aprovada: true, linkOficial: null, votos: [], orientacoes: [] };
  const sob = { sigla: 'PEC', numero: 100, ano: 2015, idCasa: 1 };
  const lidas = [
    { ...base, idOficial: '1-1', dataHora: '2026-03-04 20:00:00', descricao: 'Aprovada a Preferência.', projeto: sob },
    { ...base, idOficial: '1-2', dataHora: '2026-03-04 21:00:00', descricao: 'Aprovada, em primeiro turno, a Proposta de Emenda à Constituição nº 7, de 2026.', projeto: sob },
    { ...base, idOficial: '1-3', dataHora: '2026-03-05 10:00:00', descricao: 'Aprovado o Requerimento.', projeto: sob },
  ];
  const r = seguirApensacao(/** @type {any} */ (lidas));
  assert.deepEqual(r[0].projeto, { sigla: 'PEC', numero: 7, ano: 2026, idCasa: null });
  assert.equal(/** @type {any} */ (r[0]).apensada, true);
  assert.deepEqual(r[1].projeto, sob); // a citação na própria descrição resolve na gravação
  assert.deepEqual(r[2].projeto, sob); // outro dia: sem desvio
});

test('rotinaDaVez: diárias na hora certa, uma vez por dia; senão a de sessão a cada 10 min', async () => {
  const { rotinaDaVez } = await import('./votacoes.mjs');
  const hoje = '2026-12-11';
  const feito = { hoje, situacaoEm: hoje, pautaEm: hoje, repasseEm: hoje };
  assert.equal(rotinaDaVez({ ...feito, hora: 5, situacaoEm: null, minutosDesdeColeta: 3 }), null);
  assert.equal(rotinaDaVez({ ...feito, hora: 6, situacaoEm: '2026-12-10', minutosDesdeColeta: 3 }), 'situacao');
  assert.equal(rotinaDaVez({ ...feito, hora: 7, pautaEm: '2026-12-10', minutosDesdeColeta: 3 }), 'pauta');
  assert.equal(rotinaDaVez({ ...feito, hora: 22, repasseEm: '2026-12-10', minutosDesdeColeta: 3 }), null);
  assert.equal(rotinaDaVez({ ...feito, hora: 23, repasseEm: '2026-12-10', minutosDesdeColeta: 3 }), 'repasse');
  assert.equal(rotinaDaVez({ ...feito, hora: 15, minutosDesdeColeta: 9 }), null);
  assert.equal(rotinaDaVez({ ...feito, hora: 15, minutosDesdeColeta: 10 }), 'sessao');
  assert.equal(rotinaDaVez({ ...feito, hora: 15, minutosDesdeColeta: null }), 'sessao');
});

test('mencionaProjeto', async () => {
  const { mencionaProjeto } = await import('./votacoes.mjs');
  const pec = { sigla: 'PEC', numero: 7, ano: 2026, apelido: 'PEC da reforma exemplo' };
  assert.equal(mencionaProjeto('Senhor Presidente, a PEC 7 vai mudar tudo.', pec), true);
  assert.equal(mencionaProjeto('a PEC nº 7/2026 é urgente', pec), true);
  assert.equal(mencionaProjeto('a Proposta de Emenda à Constituição nº 7, de 2026, chega hoje', pec), true);
  assert.equal(mencionaProjeto('a PEC 7/2019 já foi votada', pec), false);
  assert.equal(mencionaProjeto('a PEC 70 é outra', pec), false);
  assert.equal(mencionaProjeto('o PL 7 não é a PEC', pec), false);
  assert.equal(mencionaProjeto('votamos hoje a PEC da Reforma Exemplo', pec), true);
  const pl = { sigla: 'PL', numero: 6155, ano: 2026 };
  assert.equal(mencionaProjeto('o Projeto de Lei nº 6.155, de 2026', pl), true);
  assert.equal(mencionaProjeto('o PL 6155', pl), true);
  assert.equal(mencionaProjeto('o PL 61550', pl), false);
});
