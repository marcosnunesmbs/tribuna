import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITE_BLUESKY, LIMITE_X, LINK_NO_X, contarCaracteres, linkCompartilhado, linksDeCompartilhamento,
  textoCompartilhado, textoCurto, linksDoResultado, textoResultadoCompartilhado, textoResultadoCurto,
  linksDaPagina, textoDaPagina,
} from './compartilhar.mjs';

// Parlamentar fictício (regra do projeto: nunca inventar fala de pessoa real).
const SITE = 'https://tribuna.exemplo.org';
const trechoDe = (n) => 'Fala de teste com acentuação sobre orçamento público. '.repeat(20).slice(0, n);
const citacao = (n, casa = 'camara') => ({
  id: 'c1', trecho: trechoDe(n), parlamentar: 'Fulana de Tal', partido: 'PXX', uf: 'ZZ', casa, data: '2026-12-08T14:32',
});
const params = (url) => Object.fromEntries(new URL(url).searchParams);

test('marca de origem por rede', () => {
  assert.equal(linkCompartilhado(SITE, 'c1', 'tg'), `${SITE}/citacao/c1?de=tg`);
  assert.equal(linkCompartilhado(`${SITE}/`, 'c1', 'x'), `${SITE}/citacao/c1?de=x`);
  const l = linksDeCompartilhamento(citacao(140), SITE);
  assert.equal(params(l.tg).url, `${SITE}/citacao/c1?de=tg`);
  assert.equal(params(l.x).url, `${SITE}/citacao/c1?de=x`);
  assert.equal(params(l.fb).u, `${SITE}/citacao/c1?de=fb`);
  assert.ok(params(l.wa).text.endsWith(`${SITE}/citacao/c1?de=wa`));
  assert.ok(params(l.bs).text.endsWith(`${SITE}/citacao/c1?de=bs`));
  assert.equal(l.nativo.url, `${SITE}/citacao/c1?de=nt`);
  assert.equal(l.copiar, `${SITE}/citacao/c1?de=cp`);
});

test('trecho curto no X vai inteiro, com autor', () => {
  const c = citacao(140);
  const t = params(linksDeCompartilhamento(c, SITE).x).text;
  assert.equal(t, `“${c.trecho}” — Fulana de Tal (PXX-ZZ), Câmara, 08/12/2026`);
  assert.ok(contarCaracteres(t) + 1 + LINK_NO_X <= LIMITE_X);
});

test('trecho longo no X vira a forma curta, sem pedaço do trecho', () => {
  const c = citacao(402);
  const t = params(linksDeCompartilhamento(c, SITE).x).text;
  assert.equal(t, 'Fulana de Tal (PXX-ZZ) na Câmara, 08/12/2026:');
  assert.ok(!t.includes('…') && !t.includes('...'));
});

test('Bluesky conta o link inteiro', () => {
  const curto = citacao(140);
  const link = linkCompartilhado(SITE, 'c1', 'bs');
  assert.ok(textoCompartilhado(curto, 'bs', link).startsWith('“'));
  // No limite: cabe no X (link vale 23), mas não no Bluesky (link inteiro).
  const base = contarCaracteres(textoCompartilhado(citacao(0), 'wa', link)); // texto sem trecho
  const n = LIMITE_BLUESKY - base - 1 - contarCaracteres(link) + 1; // 1 caractere além do limite
  const c = citacao(n);
  assert.equal(textoCompartilhado(c, 'bs', link), textoCurto(c));
  assert.ok(textoCompartilhado(c, 'x', link).startsWith('“'));
  assert.equal(textoCompartilhado(citacao(n - 1), 'bs', link).startsWith('“'), true);
});

test('WhatsApp, Telegram e nativo levam o trecho completo mesmo longo', () => {
  const c = citacao(450, 'senado');
  const l = linksDeCompartilhamento(c, SITE);
  const esperado = `“${c.trecho}” — Fulana de Tal (PXX-ZZ), Senado, 08/12/2026`;
  assert.equal(params(l.wa).text, `${esperado}\n\n${SITE}/citacao/c1?de=wa`);
  assert.equal(params(l.tg).text, esperado);
  assert.equal(l.nativo.text, esperado);
  assert.equal(textoCurto(c), 'Fulana de Tal (PXX-ZZ) no Senado, 08/12/2026:');
});

test('Facebook só recebe o link', () => {
  const p = params(linksDeCompartilhamento(citacao(140), SITE).fb);
  assert.deepEqual(Object.keys(p), ['u']);
});

test('contagem por grafema: acento combinado e emoji contam 1', () => {
  assert.equal(contarCaracteres('ação'), 4);
  assert.equal(contarCaracteres('á'), 1); // "á" decomposto
  assert.equal(contarCaracteres('👍🏽'), 1);
  assert.equal(contarCaracteres('👨‍👩‍👧'), 1);
});

const resultado = (titulo) => ({
  caminho: '/projeto/pec-26-2026/votacao/camara-9', titulo, sigla: 'PEC', numero: 26, ano: 2026,
  casa: 'camara', aprovada: true, sim: 380, nao: 110,
});

test('resultado: texto com título e placar, link para a votação com ?de=', () => {
  const r = resultado('Câmara aprova a PEC 26/2026 em 1º turno');
  const l = linksDoResultado(r, SITE);
  assert.equal(l.copiar, `${SITE}/projeto/pec-26-2026/votacao/camara-9?de=cp`);
  assert.equal(params(l.x).text, 'Câmara aprova a PEC 26/2026 em 1º turno: 380 a 110');
  assert.equal(params(l.x).url, `${SITE}/projeto/pec-26-2026/votacao/camara-9?de=x`);
  assert.equal(l.nativo.text, 'Câmara aprova a PEC 26/2026 em 1º turno: 380 a 110');
});

test('resultado: título que não cabe no X vira a forma curta com o placar', () => {
  const r = resultado('Câmara aprova '.padEnd(300, 'x'));
  assert.equal(textoResultadoCompartilhado(r, 'x', 'l'), 'PEC 26/2026 aprovada na Câmara: 380 a 110');
  assert.equal(textoResultadoCompartilhado(r, 'wa', 'l').length > 280, true);
  assert.equal(textoResultadoCurto({ ...r, sigla: 'PL', casa: 'senado', aprovada: false }), 'PL 26/2026 rejeitado no Senado: 380 a 110');
});

test('página: texto completo e link com ?de=; forma curta quando não cabe no X', () => {
  const pg = { caminho: '/projeto/pec-26-2026', texto: 'PEC 26/2026: votações e quem votou', curto: 'PEC 26/2026' };
  const l = linksDaPagina(pg, SITE);
  assert.equal(l.copiar, `${SITE}/projeto/pec-26-2026?de=cp`);
  assert.equal(params(l.x).text, 'PEC 26/2026: votações e quem votou');
  assert.equal(l.nativo.url, `${SITE}/projeto/pec-26-2026?de=nt`);
  const longo = { ...pg, texto: 'x'.repeat(300) };
  assert.equal(textoDaPagina(longo, 'x', 'l'), 'PEC 26/2026');
  assert.equal(textoDaPagina(longo, 'wa', 'l'), longo.texto);
  assert.equal(textoDaPagina(pg, 'fb', 'l'), '');
});

test('resultado: votação simbólica vai sem placar', () => {
  const r = { ...resultado('Câmara aprova a PEC 26/2026'), sim: 0, nao: 0 };
  assert.equal(textoResultadoCompartilhado(r, 'wa', 'l'), 'Câmara aprova a PEC 26/2026');
  assert.equal(textoResultadoCurto(r), 'PEC 26/2026 aprovada na Câmara');
});
