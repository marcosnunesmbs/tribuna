import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cacheVencido, contarFrentes, deCargosSenado, deComissoesSenado, deRecursosSenado, lerPerfilCamara, lerReais,
  leuAlgo, licencasSenado, montarMandatoCamara, montarMandatoSenado, presencaSenado, atividadeSenado,
} from './mandato.mjs';

const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const json = (n) => JSON.parse(fx(n));
const HTML = fx('camara-perfil.html');

test('lerReais aceita o formato brasileiro e recusa o resto', () => {
  assert.equal(lerReais('R$ 1.051.128,63'), 1051128.63);
  assert.equal(lerReais('409,67'), 409.67);
  assert.throws(() => lerReais('1,051,128.63'));
  assert.throws(() => lerReais('—'));
});

test('perfil da Câmara: presença, atividade e atualização', () => {
  const { dados, falhas, atualizadoNaCasa } = lerPerfilCamara(HTML, 2026);
  assert.deepEqual(falhas, []);
  assert.deepEqual(dados.presenca, {
    plenario: { presente: 92, justificadas: 0, naoJustificadas: 0 },
    comissoes: { presente: 102, justificadas: 2, naoJustificadas: 20 },
  });
  assert.deepEqual(dados.atividade, { autoria: 138, relatorias: 19, votacoesNominais: 153, discursos: 11 });
  assert.equal(atualizadoNaCasa, '2026-12-11T09:12');
});

test('perfil da Câmara: cota com meses, verba e recursos', () => {
  const { dados } = lerPerfilCamara(HTML, 2026);
  assert.equal(dados.cota.gasto, 495298.09);
  assert.equal(dados.cota.limite, 589185.74);
  assert.equal(dados.cota.meses.length, 12);
  assert.deepEqual(dados.cota.meses[6], { mes: 7, valor: 66168.12, pct: 172.6 });
  assert.deepEqual(dados.gabinete, { gasto: 1051128.63, limite: 1108192.53, pessoasAtivas: 23 });
  assert.deepEqual(dados.recursos, {
    salario: 46366.19, imovelFuncional: true, imovelFuncionalDesde: '2019-04-16', auxilioMoradia: false, viagens: 0,
  });
});

test('perfil da Câmara: emendas, comissões atuais e cargos do ano', () => {
  const { dados } = lerPerfilCamara(HTML, 2026);
  assert.equal(dados.emendas.length, 3);
  assert.deepEqual(dados.emendas[1], {
    descricao: 'Estruturacao De Unidades De Atencao Especializada Em Saude - No Estado De Sao Paulo',
    autorizado: 5317501, empenhado: 4337875, pago: 1849814.5,
  });
  assert.equal(dados.comissoes.length, 5);
  assert.deepEqual(dados.comissoes.at(-1), { nome: 'Comissão de Constituição e Justiça e de Cidadania', titulo: 'Suplente' });
  // O cargo que terminou em 2025 fica de fora.
  assert.equal(dados.cargos.length, 5);
  assert.deepEqual(dados.cargos[0], { cargo: '2º coordenador adjunto', orgao: 'Observatório Nacional da Mulher Na Política', desde: '2025-05-21', ate: null });
  assert.ok(!dados.cargos.some((c) => c.ate === '2025-09-16'));
});

test('perfil da Câmara: rótulo mudado derruba só a seção dele', () => {
  const html = HTML.replace('Sobre Presença em Plenário', 'Presença no Plenário (novo)').replace('Autorizado:', 'Valor autorizado:');
  const { dados, falhas } = lerPerfilCamara(html, 2026);
  assert.deepEqual(falhas.map((f) => f.secao), ['presenca']);
  assert.equal(dados.presenca, undefined);
  assert.equal(dados.emendas.length, 2); // a primeira emenda some, as outras seguem
  assert.equal(dados.atividade.autoria, 138);
});

test('perfil da Câmara: número em formato estranho vira falha, nunca valor parcial', () => {
  const html = HTML.replace('495.298,09', '495,298.09');
  const { dados, falhas } = lerPerfilCamara(html, 2026);
  assert.ok(falhas.some((f) => f.secao === 'cota'));
  assert.equal(dados.cota, undefined);
});

test('montarMandatoCamara junta frentes e marca falhas', () => {
  const m = montarMandatoCamara({ html: HTML, frentes: json('camara-frentes.json'), ano: 2026 });
  assert.equal(m.casa, 'camara');
  assert.equal(m.frentes, 3);
  assert.deepEqual(m.falhas, []);
  const sem = montarMandatoCamara({ html: null, frentes: null, ano: 2026 });
  assert.deepEqual(sem.falhas, ['perfil', 'frentes']);
  assert.equal(leuAlgo(sem), false);
  assert.equal(contarFrentes({ dados: [] }), 0);
});

test('nenhum dado pessoal no que é guardado', () => {
  const texto = JSON.stringify([
    montarMandatoCamara({ html: HTML, frentes: json('camara-frentes.json'), ano: 2026 }),
    montarMandatoSenado(senado()),
  ]);
  assert.doesNotMatch(texto, /cpf|nascimento|@|telefone|chefe|passaporte|nomeCivil/i);
});

function senado(ano = 2026) {
  return {
    codigo: 4639, ano,
    recursos: json('senado-recursos.json'), comissoes: json('senado-comissoes.json'), cargos: json('senado-cargos.json'),
    licencas: json('senado-licencas.json'), votacoes: json('senado-votacoes.json'), autoria: json('senado-autoria.json'),
    relatoria: json('senado-relatoria.json'), discursos: json('senado-discursos.json'),
  };
}

test('presença no Senado pelas votações nominais', () => {
  const v = json('senado-votacoes.json');
  assert.deepEqual(presencaSenado(v, 4639), { total: 8, votou: 8, afastado: 0, ausente: 0 });
  // Ana Exemplo: AP (atividade autorizada) conta como afastada; P-NRV e Votou contam como votou.
  assert.deepEqual(presencaSenado(v, 6358), { total: 8, votou: 6, afastado: 2, ausente: 0 });
  const comFalta = [{ votos: [{ codigoParlamentar: 1, siglaVotoParlamentar: 'NCom' }] },
    { votos: [{ codigoParlamentar: 1, siglaVotoParlamentar: 'LS' }] }, { votos: [{ codigoParlamentar: 2, siglaVotoParlamentar: 'Sim' }] }];
  assert.deepEqual(presencaSenado(comFalta, 1), { total: 2, votou: 0, afastado: 1, ausente: 1 });
});

test('licenças do Senado contam só os dias dentro do ano, inclusive o primeiro e o último', () => {
  const j = { LicencaParlamentar: { Parlamentar: { Licencas: { Licenca: [
    { DataInicio: '2025-12-30', DataFim: '2026-01-02' }, { DataInicio: '2026-08-11', DataFim: '2026-08-15' },
    { DataInicio: '2024-01-01', DataFim: '2024-01-05' }] } } } };
  assert.deepEqual(licencasSenado(j, 2026), { licencas: 2, dias: 7 });
  assert.deepEqual(licencasSenado(json('senado-licencas.json'), 2025).licencas > 0, true);
});

test('recursos, comissões e cargos do Senado', () => {
  const r = deRecursosSenado(json('senado-recursos.json'));
  assert.equal(r.cota.categorias[0].valor >= r.cota.categorias.at(-1).valor, true);
  assert.ok(r.cota.categorias.every((c) => c.valor > 0));
  assert.equal(typeof r.cota.foraDaCota, 'number');
  assert.equal(r.gabinete.pessoasAtivas > 0, true);
  assert.deepEqual(r.recursos, { imovelFuncional: false, auxilioMoradia: false });
  const c = deComissoesSenado(json('senado-comissoes.json'));
  assert.ok(c.length > 0 && c.every((x) => x.nome));
  assert.equal(c.findIndex((x) => x.titulo === 'Suplente') === -1 || c.findIndex((x) => x.titulo === 'Suplente') > c.findLastIndex((x) => x.titulo === 'Titular'), true);
  const cg = deCargosSenado(json('senado-cargos.json'), 2026);
  assert.ok(cg.every((x) => !x.ate || x.ate >= '2026-01-01'));
  assert.ok(cg.every((x) => /^[A-ZÁ-Ú0-9]/.test(x.cargo) && x.cargo.slice(1) === x.cargo.slice(1).toLowerCase()));
});

test('atividade do Senado filtra pelo ano', () => {
  const f = senado();
  assert.deepEqual(atividadeSenado({ ...f, ano: 2023 }).autoria, 6);
  assert.equal(atividadeSenado(f).autoria, 0);
  assert.equal(atividadeSenado(f).relatorias, 5);
  assert.throws(() => atividadeSenado({ ...f, autoria: null }));
});

test('montarMandatoSenado: resposta que falhou vira falha só da seção', () => {
  const m = montarMandatoSenado({ ...senado(), recursos: null });
  assert.deepEqual(m.falhas, ['recursos']);
  assert.equal(m.cota, undefined);
  assert.equal(m.presenca.votacoes.total, 8);
  assert.equal(m.atividade.votacoesNominais, 8);
  assert.ok(m.comissoes.length > 0);
  assert.equal(leuAlgo(m), true);
});

test('cacheVencido: 12 horas a partir da hora de Brasília', () => {
  const agora = new Date('2026-12-12T15:00:00-03:00');
  assert.equal(cacheVencido('2026-12-12 03:01:00', agora), false); // 11 h 59
  assert.equal(cacheVencido('2026-12-12 02:59:00', agora), true); // 12 h 01
  assert.equal(cacheVencido(null, agora), true);
  assert.equal(cacheVencido('lixo', agora), true);
});
