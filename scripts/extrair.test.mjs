import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escolherTrecho, classificar, acharSessao, linksNotasTaquigraficas, inicioTransmissao, segundoNoVideo, semCabecalho,
  faltaNoVideo, trechosDaSessao, acharTrecho,
} from './extrair.mjs';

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

test('cabeçalho do Senado (travessão) também sai', () => {
  assert.equal(semCabecalho('O SR. FULANO (Bloco/PX - SE. Pela ordem.) – Presidente, são dois assuntos.'), 'Presidente, são dois assuntos.');
});

test('lê os links das notas taquigráficas, com o HTML quebrado em linhas', () => {
  const html = `<a href="TextoHTML.asp?etapa=5
							&amp;nuSessao=196.2026
							&amp;nuQuarto=5638442
							&amp;dtHorarioQuarto=12:32
							&amp;Data=04/12/2026
							&amp;txApelido=Fulana Exemplo
							&amp;txEtapa=">texto</a>`;
  const [l] = linksNotasTaquigraficas(html);
  assert.equal(l.hora, '12:32');
  assert.equal(l.apelido, 'Fulana Exemplo');
  assert.ok(l.url.startsWith('https://www.camara.leg.br/internet/sitaqweb/TextoHTML.asp?etapa=5&nuSessao=196.2026'));
  assert.ok(!/\s/.test(l.url));
});

test('minutagem: hora de Brasília contra início da transmissão em UTC', () => {
  const html = '..."liveBroadcastDetails":{"isLiveNow":false,"startTimestamp":"2026-12-04T14:18:20+00:00"}...';
  const inicio = inicioTransmissao(html);
  assert.equal(inicio, '2026-12-04T14:18:20+00:00');
  // 12:32 em Brasília = 15:32 UTC; 1h13m40s depois do início, menos 30 s de folga.
  assert.equal(segundoNoVideo('2026-12-04T12:32', inicio), 4420 - 30);
  assert.equal(segundoNoVideo('2026-12-04T11:18', inicio), 0); // logo no começo
  assert.equal(segundoNoVideo('2026-12-03T12:32', inicio), null); // antes da transmissão
  assert.equal(segundoNoVideo('2026-12-04T12:32', null), null);
});

test('minutagem: vídeo gravado sem pedaços da transmissão e hora exata do trecho', () => {
  const html = '"startTimestamp":"2026-12-08T17:43:16+00:00","endTimestamp":"2026-12-09T01:08:57+00:00"...' +
    '"lengthSeconds":"26008"';
  assert.equal(faltaNoVideo(html), 733); // 12 min da transmissão não estão no vídeo
  assert.equal(faltaNoVideo('sem dados'), null);
  // Instante exato (ms): recua só 3 s.
  assert.equal(segundoNoVideo(Date.parse('2026-12-08T17:53:16Z'), '2026-12-08T17:43:16+00:00'), 600 - 3);
});

test('acha o vídeo da fala na página da sessão pelo orador e pela hora mais próxima', () => {
  const item = (nome, t) =>
    `<a id="link-trecho-video" href="https://www.camara.leg.br/evento-legislativo/85671?a&#x3D;591017&amp;t&#x3D;${t}` +
    `&trechosOrador=&crawl=no" class="chamada__link-trecho" titulo="${nome}">`;
  const html = item('FULANA DE TAL', Date.parse('2026-12-08T21:02:30-03:00')) +
    item('FULANA DE TAL', Date.parse('2026-12-08T20:38:51-03:00')) + item('OUTRO NOME', Date.parse('2026-12-08T21:00:10-03:00'));
  const trechos = trechosDaSessao(html);
  assert.equal(trechos.length, 3);
  assert.equal(trechos[0].url, `https://www.camara.leg.br/evento-legislativo/85671?a=591017&t=${Date.parse('2026-12-08T21:02:30-03:00')}`);
  // A API dá 21:00 para a fala que começa 21:02:30; nome sem acento e com outra caixa ainda casa.
  assert.equal(acharTrecho(trechos, 'Fulana de Tál', '2026-12-08T21:00').inicio, Date.parse('2026-12-08T21:02:30-03:00'));
  assert.equal(acharTrecho(trechos, 'Fulana de Tal', '2026-12-08T20:36').inicio, Date.parse('2026-12-08T20:38:51-03:00'));
  assert.equal(acharTrecho(trechos, 'Fulana de Tal', '2026-12-08T19:00'), null); // longe demais
});

test('"V. Exa." (com espaço, como no Senado) não corta a frase', () => {
  const t = 'O SR. FULANO (PX - SE. Pela ordem.) – Quero pedir a V. Exa. atenção para o projeto que cria vagas em escola pública para todas as crianças do país.';
  const r = escolherTrecho(t, temas);
  assert.match(r.trecho, /^Quero pedir a V\. Exa\. atenção/);
});

// ---------- Seleção por IA (texto fictício) ----------
import { idCitacao, localizarLiteral, conferirResposta, extrairJson, montarPrompt } from './extrair.mjs';

const FALA_IA = 'O SR. FULANO DE TAL (PX - AC) – Bom dia a todos.\n' +
  'Precisamos ampliar o orçamento da saúde básica nos municípios do interior, porque as filas só aumentam.\n' +
  'Também quero falar da merenda escolar, que está atrasada há meses em várias cidades.';

test('id da citação sai do código oficial da fala', () => {
  assert.equal(idCitacao('CD-160575-202612041232'), 'c160575-202612041232');
  assert.equal(idCitacao('SF-512345'), 's512345');
  assert.throws(() => idCitacao('XX-1'));
});

test('localizarLiteral devolve o texto oficial e o parágrafo', () => {
  const r = localizarLiteral(FALA_IA, 'Precisamos ampliar o orçamento da saúde básica nos municípios do interior, porque as filas só aumentam.');
  assert.ok(r);
  assert.ok(r.contexto.startsWith('Precisamos'));
  assert.ok(!r.contexto.includes('Bom dia'));
});

test('localizarLiteral tolera só espaço/quebra de linha e aspas em volta', () => {
  const r = localizarLiteral(FALA_IA, '“Precisamos ampliar  o orçamento\nda saúde básica”');
  assert.equal(r.trecho, 'Precisamos ampliar o orçamento da saúde básica');
});

test('localizarLiteral rejeita qualquer palavra, acento ou pontuação diferente', () => {
  assert.equal(localizarLiteral(FALA_IA, 'Precisamos ampliar o orcamento da saúde básica'), null); // sem acento
  assert.equal(localizarLiteral(FALA_IA, 'Precisamos aumentar o orçamento da saúde básica'), null); // palavra trocada
  assert.equal(localizarLiteral(FALA_IA, 'precisamos ampliar o orçamento da saúde básica'), null); // maiúscula
  assert.equal(localizarLiteral(FALA_IA, 'Precisamos ampliar o orçamento... as filas só aumentam.'), null); // reticências
  assert.equal(localizarLiteral(FALA_IA, ''), null);
});

test('localizarLiteral no primeiro parágrafo tira o cabeçalho taquigráfico do contexto', () => {
  const r = localizarLiteral('A SRA. BELTRANA (PY - RR) – Quero registrar que a ponte da BR-000 caiu de novo e ninguém foi responsabilizado.', 'a ponte da BR-000 caiu de novo');
  assert.ok(r.contexto.startsWith('Quero registrar'));
});

test('conferirResposta aceita só trecho literal e temas ativos', () => {
  const slugs = ['saude', 'educacao'];
  const ok = conferirResposta(
    { relevante: true, trecho: 'Precisamos ampliar o orçamento da saúde básica nos municípios do interior, porque as filas só aumentam.', temas: ['saude', 'inventado'], motivo: 'proposta' },
    FALA_IA, slugs,
  );
  assert.equal(ok.tipo, 'citacao');
  assert.deepEqual(ok.temas, ['saude']);

  const inventado = conferirResposta(
    { relevante: true, trecho: 'Precisamos dobrar o orçamento da saúde básica nos municípios do interior, porque as filas só aumentam.', temas: ['saude'], motivo: '' },
    FALA_IA, slugs,
  );
  assert.equal(inventado.tipo, 'rejeitada');

  assert.equal(conferirResposta({ relevante: false, trecho: '', temas: [], motivo: 'só cumprimentos' }, FALA_IA, slugs).tipo, 'nada');
  assert.equal(conferirResposta({ relevante: true, trecho: 'Bom dia a todos.', temas: ['outro'], motivo: '' }, FALA_IA, slugs).tipo, 'nada');
  // Curto demais, mesmo sendo literal.
  assert.equal(conferirResposta({ relevante: true, trecho: 'Bom dia a todos.', temas: ['saude'], motivo: '' }, FALA_IA, slugs).tipo, 'rejeitada');
});

test('extrairJson aceita cerca de código e texto em volta', () => {
  assert.deepEqual(extrairJson('```json\n{"a": 1}\n```'), { a: 1 });
  assert.deepEqual(extrairJson('Resposta: {"a": 2} pronto'), { a: 2 });
  assert.throws(() => extrairJson('sem json'));
});

test('prompt lista só os temas recebidos e traz a fala entre marcadores', () => {
  const p = montarPrompt(
    { transcricao: FALA_IA, parlamentar: 'Fulano de Tal', partido: 'PX', uf: 'AC', casa: 'camara', data: '01/12/2026', tipo: 'Breves Comunicações' },
    [{ slug: 'saude', nome: 'Saúde', descricao: 'SUS e atenção básica', palavrasChave: ['SUS'] }],
  );
  assert.match(p, /- saude: Saúde/);
  assert.match(p, /<<<FALA\n[\s\S]*merenda[\s\S]*\nFALA>>>/);
  assert.doesNotMatch(p, /educacao/);
});

test('conferirResposta: projetos da lista; citação só com projeto, sem tema', () => {
  const trecho = 'Precisamos ampliar o orçamento da saúde básica nos municípios do interior, porque as filas só aumentam.';
  const so = conferirResposta({ relevante: true, trecho, temas: [], projetos: ['pec-26-2026', 'pl-1-2000'], motivo: '' }, FALA_IA, ['saude'], ['pec-26-2026']);
  assert.equal(so.tipo, 'citacao');
  assert.deepEqual([so.temas, so.projetos], [[], ['pec-26-2026']]);
  const nenhum = conferirResposta({ relevante: true, trecho, temas: [], projetos: ['pl-1-2000'], motivo: '' }, FALA_IA, ['saude'], ['pec-26-2026']);
  assert.equal(nenhum.tipo, 'nada');
  // Resposta sem o campo (motor antigo) continua valendo pelos temas.
  assert.deepEqual(conferirResposta({ relevante: true, trecho, temas: ['saude'], motivo: '' }, FALA_IA, ['saude']).projetos, []);
});

test('prompt com projetos acompanhados: identificador, apelido, resumo e ementa cortada', () => {
  const fala = { transcricao: FALA_IA, parlamentar: 'Fulano de Tal', partido: 'PX', uf: 'AC', casa: 'camara', data: '01/12/2026', tipo: 'Breves' };
  const p = montarPrompt(fala, [{ slug: 'saude', nome: 'Saúde', palavrasChave: [] }],
    [{ slug: 'pec-26-2026', sigla: 'PEC', numero: 26, ano: 2026, apelido: 'PEC do exemplo', resumo: 'Muda regras.', ementa: 'x'.repeat(500) }]);
  assert.match(p, /Projetos em discussão no Congresso:\n- pec-26-2026: PEC 26\/2026 \("PEC do exemplo"\)\n {2}Resumo: Muda regras\.\n {2}Ementa: x{400}…/);
  assert.doesNotMatch(montarPrompt(fala, [{ slug: 'saude', nome: 'Saúde', palavrasChave: [] }]), /Projetos em discussão/);
});
