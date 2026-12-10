import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularCusto, escolherCusto, formatarUsd, idNoCatalogo, precoDoCatalogo, precoDoPricing, precoManual,
} from './custo.mjs';

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

// Formato do catálogo público do OpenRouter (US$ por token, em texto).
const CATALOGO = [
  {
    id: 'google/gemini-lite',
    pricing: { prompt: '0.0000001', completion: '0.0000004', input_cache_read: '0.00000001', internal_reasoning: '0.0000004' },
  },
  {
    id: 'google/gemini-pro',
    pricing: {
      prompt: '0.000002', completion: '0.000012', input_cache_read: '0.0000002', internal_reasoning: '0.000012',
      overrides: [{ min_prompt_tokens: 200000, prompt: '0.000004', completion: '0.000018', input_cache_read: '0.0000004' }],
    },
  },
  { id: 'vendor/sem-raciocinio', pricing: { prompt: '0.000001', completion: '0.000002' } },
];

test('idNoCatalogo: Gemini ganha prefixo google/, OpenRouter fica igual, CLIs não têm', () => {
  assert.equal(idNoCatalogo('gemini', 'gemini-lite'), 'google/gemini-lite');
  assert.equal(idNoCatalogo('gemini', 'models/gemini-lite'), 'google/gemini-lite');
  assert.equal(idNoCatalogo('openrouter', 'google/gemini-lite'), 'google/gemini-lite');
  assert.equal(idNoCatalogo('claude', 'haiku'), null);
});

test('modelo no catálogo: entrada sem cache, cache, saída e raciocínio', () => {
  const preco = precoDoCatalogo(CATALOGO, 'gemini', 'gemini-lite');
  const uso = { entrada: 1000, entradaCache: 400, saida: 200, raciocinio: 100 };
  perto(calcularCusto(uso, preco), 600 * 1e-7 + 400 * 1e-8 + 200 * 4e-7 + 100 * 4e-7);
});

test('prompt longo usa a faixa maior; raciocínio sem preço na faixa vai como saída da faixa', () => {
  const preco = precoDoCatalogo(CATALOGO, 'gemini', 'gemini-pro');
  const curto = { entrada: 1000, saida: 100, raciocinio: 10 };
  perto(calcularCusto(curto, preco), 1000 * 2e-6 + 100 * 12e-6 + 10 * 12e-6);
  const longo = { entrada: 250000, entradaCache: 50000, saida: 100, raciocinio: 10 };
  perto(calcularCusto(longo, preco), 200000 * 4e-6 + 50000 * 4e-7 + 100 * 18e-6 + 10 * 18e-6);
});

test('sem internal_reasoning nem cache no catálogo: raciocínio = saída, cache = entrada', () => {
  const preco = precoDoPricing(CATALOGO[2].pricing);
  perto(calcularCusto({ entrada: 10, entradaCache: 4, saida: 1, raciocinio: 2 }, preco), 10 * 1e-6 + 3 * 2e-6);
});

test('modelo ausente ou motor sem catálogo devolve null', () => {
  assert.equal(precoDoCatalogo(CATALOGO, 'gemini', 'gemini-2.5-flash'), null);
  assert.equal(precoDoCatalogo(CATALOGO, 'claude', 'haiku'), null);
  assert.equal(precoDoCatalogo(null, 'gemini', 'gemini-lite'), null);
  assert.equal(precoDoPricing({ prompt: 'x' }), null);
});

test('preço manual: US$ por milhão vira por token', () => {
  const p = precoManual({ entrada: '0.30', entrada_cache: '0.03', saida: '2.50' });
  perto(calcularCusto({ entrada: 1_000_000, entradaCache: 0, saida: 1_000_000, raciocinio: 0 }, p), 2.8);
  perto(calcularCusto({ entrada: 1_000_000, entradaCache: 1_000_000, saida: 0, raciocinio: 0 }, p), 0.03);
  assert.equal(precoManual(null), null);
});

test('escolherCusto: API, depois manual, depois catálogo, senão sem preço', () => {
  const tabela = precoDoCatalogo(CATALOGO, 'gemini', 'gemini-lite');
  const manual = precoManual({ entrada: 1, saida: 1 });
  const uso = { entrada: 1000, entradaCache: 0, saida: 0, raciocinio: 0, custo: null };
  assert.deepEqual(escolherCusto({ ...uso, custo: 0.5 }, { manual, catalogo: tabela }), { custo: 0.5, origem: 'api', preco: null });
  assert.equal(escolherCusto(uso, { manual, catalogo: tabela }).origem, 'manual');
  const t = escolherCusto(uso, { catalogo: tabela });
  assert.equal(t.origem, 'tabela');
  perto(t.custo, 1e-4);
  assert.deepEqual(escolherCusto(uso, {}), { custo: null, origem: 'sem_preco', preco: null });
});

test('formatarUsd: 2 casas; abaixo de 1 centavo, 2 algarismos significativos', () => {
  assert.equal(formatarUsd(1.5), 'US$ 1,50');
  assert.equal(formatarUsd(0.0012), 'US$ 0,0012');
  assert.equal(formatarUsd(0.000016), 'US$ 0,000016');
  assert.equal(formatarUsd(0), 'US$ 0,00');
  assert.equal(formatarUsd(null), '—');
});
