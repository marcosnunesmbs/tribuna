import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canalDaAbertura, criarFreio, diaEmBrasilia, ehRobo, origemPeloReferrer, redeDaPrevia, validarEvento, variacao,
} from './estatisticas.mjs';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

test('robôs: buscadores, prévias e navegadores automatizados', () => {
  for (const ua of [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1) Chrome/131.0 Safari/537.36',
    'WhatsApp/2.23.20.0 A',
    'TelegramBot (like TwitterBot)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Mozilla/5.0 (compatible; Bluesky Cardyb/1.1; +mailto:support@bsky.app)',
    'Mozilla/5.0 HeadlessChrome/131.0',
    '',
  ]) assert.equal(ehRobo(ua), true, ua);
  assert.equal(ehRobo(CHROME), false);
  assert.equal(ehRobo(IPHONE), false);
});

test('rede da prévia pelo user-agent', () => {
  assert.equal(redeDaPrevia('TelegramBot (like TwitterBot)'), 'tg');
  assert.equal(redeDaPrevia('WhatsApp/2.23.20.0 A'), 'wa');
  assert.equal(redeDaPrevia('Twitterbot/1.0'), 'x');
  assert.equal(redeDaPrevia('facebookexternalhit/1.1'), 'fb');
  assert.equal(redeDaPrevia('Mozilla/5.0 (compatible; Bluesky Cardyb/1.1)'), 'bs');
  assert.equal(redeDaPrevia(CHROME), null);
  assert.equal(redeDaPrevia(''), null);
});

test('origem pelo referrer: só o rótulo, nunca o endereço', () => {
  const host = 'tribuna.exemplo.org';
  assert.equal(origemPeloReferrer('', host), 'direto');
  assert.equal(origemPeloReferrer('https://www.google.com.br/', host), 'busca');
  assert.equal(origemPeloReferrer('https://duckduckgo.com/', host), 'busca');
  assert.equal(origemPeloReferrer('https://t.co/abc', host), 'x');
  assert.equal(origemPeloReferrer('https://bsky.app/profile/x', host), 'bs');
  assert.equal(origemPeloReferrer('https://l.facebook.com/l.php?u=…', host), 'fb');
  assert.equal(origemPeloReferrer('https://tribuna.exemplo.org/tema/saude', host), 'interna');
  assert.equal(origemPeloReferrer('http://localhost:3000/', 'localhost:3000'), 'interna');
  assert.equal(origemPeloReferrer('https://jornal.exemplo.com/materia', host), 'outro');
  assert.equal(origemPeloReferrer('não é endereço', host), 'outro');
  assert.equal(origemPeloReferrer('https://notgoogle.com/', host), 'outro');
});

test('a marca ?de= conhecida vence o referrer; desconhecida é ignorada', () => {
  assert.equal(canalDaAbertura('wa', 'https://www.google.com/', 'h'), 'wa');
  assert.equal(canalDaAbertura('qualquer', 'https://www.google.com/', 'h'), 'busca');
  assert.equal(canalDaAbertura(null, '', 'h'), 'direto');
});

test('validação do corpo por listas fechadas', () => {
  assert.deepEqual(validarEvento({ evento: 'abertura', pagina: 'citacao', alvo: 'c1-2026', canal: 'wa' }),
    { evento: 'abertura', pagina: 'citacao', alvo: 'c1-2026', canal: 'wa' });
  assert.ok(validarEvento({ evento: 'abertura', pagina: 'parlamentar', alvo: 'camara:160575', canal: 'busca' }));
  assert.ok(validarEvento({ evento: 'compartilhamento', pagina: 'citacao', alvo: 'c1', canal: 'imagem' }));
  assert.ok(validarEvento({ evento: 'abertura', pagina: 'partido', alvo: 'PCdoB', canal: 'interna' }));
  assert.ok(validarEvento({ evento: 'abertura', pagina: 'uf', alvo: 'DF', canal: 'direto' }));
  for (const ruim of [
    null, 'texto', {},
    { evento: 'previa', pagina: 'citacao', alvo: 'c1', canal: 'wa' }, // prévia só o servidor conta
    { evento: 'abertura', pagina: 'admin', alvo: 'c1', canal: 'wa' },
    { evento: 'abertura', pagina: 'citacao', alvo: 'c1', canal: 'imagem' },
    { evento: 'compartilhamento', pagina: 'tema', alvo: 'saude', canal: 'wa' },
    { evento: 'compartilhamento', pagina: 'partido', alvo: 'PT', canal: 'wa' },
    { evento: 'abertura', pagina: 'citacao', alvo: '<script>', canal: 'wa' },
    { evento: 'abertura', pagina: 'citacao', alvo: 'c'.repeat(81), canal: 'wa' },
    { evento: 'abertura', pagina: 'citacao', alvo: 42, canal: 'wa' },
  ]) assert.equal(validarEvento(ruim), null, JSON.stringify(ruim));
});

test('freio: 1 por minuto por chave, só em memória', () => {
  const freio = criarFreio(60_000);
  const t = 1_000_000;
  assert.equal(freio.permitir('ip|compartilhamento|c1|x', t), true);
  let contados = 0;
  for (let i = 1; i < 50; i++) if (freio.permitir('ip|compartilhamento|c1|x', t + i * 100)) contados++;
  assert.equal(contados, 0);
  assert.equal(freio.permitir('ip|compartilhamento|c1|wa', t + 10), true); // outra chave
  assert.equal(freio.permitir('ip|compartilhamento|c1|x', t + 60_000), true); // depois de 1 min
  freio.permitir('outra', t + 200_000); // passa a limpeza
  assert.equal(freio.tamanho(), 1);
});

test('dia em Brasília e variação', () => {
  assert.equal(diaEmBrasilia(new Date('2026-12-09T02:30:00Z')), '2026-12-08'); // 23h30 em Brasília
  assert.equal(diaEmBrasilia(new Date('2026-12-09T03:30:00Z')), '2026-12-09');
  assert.equal(variacao(1284, 1088), 18);
  assert.equal(variacao(5, 0), null);
  assert.equal(variacao(0, 10), -100);
});

test('abertura pelo leitor de stories tem origem própria', () => {
  assert.deepEqual(
    validarEvento({ evento: 'abertura', pagina: 'citacao', alvo: 'c1-202612021824', canal: 'stories' }),
    { evento: 'abertura', pagina: 'citacao', alvo: 'c1-202612021824', canal: 'stories' },
  );
  assert.equal(validarEvento({ evento: 'compartilhamento', pagina: 'citacao', alvo: 'c1', canal: 'stories' }), null);
  assert.notEqual(canalDaAbertura(null, '', 'tribuna.test'), 'stories', 'só o leitor marca stories');
});

test('projeto e votação: abertura e compartilhamento das duas', () => {
  assert.ok(validarEvento({ evento: 'abertura', pagina: 'projeto', alvo: 'pec-26-2026', canal: 'direto' }));
  assert.ok(validarEvento({ evento: 'abertura', pagina: 'votacao', alvo: 'camara-2119881-412', canal: 'wa' }));
  assert.ok(validarEvento({ evento: 'compartilhamento', pagina: 'votacao', alvo: 'senado-7127', canal: 'x' }));
  assert.ok(validarEvento({ evento: 'compartilhamento', pagina: 'projeto', alvo: 'pec-26-2026', canal: 'x' }));
  assert.ok(validarEvento({ evento: 'compartilhamento', pagina: 'parlamentar', alvo: 'camara:204534', canal: 'cp' }));
});
