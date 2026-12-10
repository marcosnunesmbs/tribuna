// Custo das chamadas à IA. Funções puras (testadas em custo.test.mjs), sem banco nem rede.
//
// Uso normalizado: { entrada, entradaCache, saida, raciocinio, custo, idExterno }
//   entrada = total de tokens de entrada (com o cache); entradaCache = parte que veio do cache;
//   custo = US$ informado pela própria API (OpenRouter, Claude Code) ou null.
// Preço normalizado (US$ por token): { entrada, cache, saida, raciocinio, faixas: [{ min, ...campos }] }
//   faixas: preço diferente a partir de `min` tokens de entrada (prompts longos).

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** Converte o `pricing` do catálogo do OpenRouter para o preço normalizado; null se não der. */
export function precoDoPricing(p) {
  if (!p) return null;
  const entrada = num(p.prompt);
  const saida = num(p.completion);
  if (entrada == null || saida == null) return null;
  const faixas = (Array.isArray(p.overrides) ? p.overrides : [])
    .map((o) => {
      const f = { min: num(o.min_prompt_tokens) ?? 0 };
      if (num(o.prompt) != null) f.entrada = num(o.prompt);
      if (num(o.input_cache_read) != null) f.cache = num(o.input_cache_read);
      if (num(o.completion) != null) f.saida = num(o.completion);
      // Sem preço próprio de raciocínio na faixa: o raciocínio é cobrado como saída da faixa.
      f.raciocinio = num(o.internal_reasoning) ?? f.saida;
      return f;
    })
    .filter((f) => f.min > 0)
    .sort((a, b) => a.min - b.min);
  return {
    entrada,
    cache: num(p.input_cache_read) ?? entrada,
    saida,
    // Gemini cobra o raciocínio ("thinking") como saída.
    raciocinio: num(p.internal_reasoning) || saida,
    faixas,
  };
}

/** Id do modelo no catálogo do OpenRouter para um motor/modelo; null se o motor não tiver catálogo. */
export function idNoCatalogo(motor, modelo) {
  if (!modelo) return null;
  if (motor === 'openrouter') return modelo;
  if (motor === 'gemini') return `google/${modelo.replace(/^models\//, '')}`;
  return null;
}

/** Procura o preço de motor/modelo no catálogo (lista `data` de /api/v1/models). */
export function precoDoCatalogo(catalogo, motor, modelo) {
  const id = idNoCatalogo(motor, modelo);
  if (!id || !Array.isArray(catalogo)) return null;
  const m = catalogo.find((x) => x.id === id);
  return m ? precoDoPricing(m.pricing) : null;
}

/** Preço manual do admin (US$ por milhão) para o preço normalizado (por token). */
export function precoManual(linha) {
  if (!linha) return null;
  const entrada = num(linha.entrada);
  const saida = num(linha.saida);
  if (entrada == null || saida == null) return null;
  return {
    entrada: entrada / 1e6,
    cache: (num(linha.entrada_cache ?? linha.entradaCache) ?? entrada) / 1e6,
    saida: saida / 1e6,
    raciocinio: saida / 1e6,
    faixas: [],
  };
}

/** Preço efetivo para a quantidade de entrada: a maior faixa cujo `min` foi alcançado. */
export function precoNaFaixa(preco, entrada) {
  let p = { entrada: preco.entrada, cache: preco.cache, saida: preco.saida, raciocinio: preco.raciocinio };
  for (const f of preco.faixas ?? []) {
    if (entrada < f.min) break;
    const { min: _min, ...campos } = f;
    p = { ...p, ...campos };
  }
  return p;
}

/** Custo em US$ de um uso com um preço normalizado. */
export function calcularCusto(uso, preco) {
  const entrada = Math.max(0, Number(uso.entrada) || 0);
  const cache = Math.min(entrada, Math.max(0, Number(uso.entradaCache) || 0));
  const saida = Math.max(0, Number(uso.saida) || 0);
  const raciocinio = Math.max(0, Number(uso.raciocinio) || 0);
  const p = precoNaFaixa(preco, entrada);
  return (entrada - cache) * p.entrada + cache * p.cache + saida * p.saida + raciocinio * p.raciocinio;
}

/**
 * Decide custo e origem de uma chamada: API → preço manual → catálogo → sem preço.
 * Devolve { custo, origem, preco } (preco = o usado no cálculo, para gravar junto).
 */
export function escolherCusto(uso, { manual = null, catalogo = null } = {}) {
  if (uso.custo != null && Number.isFinite(Number(uso.custo))) {
    return { custo: Number(uso.custo), origem: 'api', preco: null };
  }
  if (manual) return { custo: calcularCusto(uso, manual), origem: 'manual', preco: manual };
  if (catalogo) return { custo: calcularCusto(uso, catalogo), origem: 'tabela', preco: catalogo };
  return { custo: null, origem: 'sem_preco', preco: null };
}

/** US$ para texto: 2 casas; abaixo de 1 centavo, 2 algarismos significativos (US$ 0,000016). */
export function formatarUsd(v) {
  if (v == null) return '—';
  const n = Number(v);
  if (n > 0 && n < 0.01) return `US$ ${n.toLocaleString('pt-BR', { maximumSignificantDigits: 2 })}`;
  return `US$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
