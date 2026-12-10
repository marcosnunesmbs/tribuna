// Configurações editáveis pelo admin (tabela `parametros`). Funções puras, testadas em
// lib/parametros.test.mjs: conferem o que veio do formulário e convertem o texto guardado no tipo certo.
// Quem lê e grava o banco é lib/dados.ts.

/** @typedef {'numero' | 'texto' | 'texto_longo' | 'booleano'} TipoParametro */

/**
 * @typedef {{ chave: string, nome: string, descricao: string, tipo: TipoParametro, valor: string,
 *   padrao: string, minimo: number | null, maximo: number | null, unidade: string | null }} Parametro
 */

export const TIPOS = ['numero', 'texto', 'texto_longo', 'booleano'];
export const TAMANHO_TEXTO = 200;
export const TAMANHO_TEXTO_LONGO = 5000;

/**
 * Confere o valor digitado no formulário. Devolve o texto a gravar ou a mensagem de erro.
 * Booleano: caixa marcada chega como "on"/"1"/"true"; desmarcada, vazia.
 * @param {Pick<Parametro, 'tipo' | 'minimo' | 'maximo' | 'nome'>} p
 * @param {string | null | undefined} bruto
 * @returns {{ ok: true, valor: string } | { ok: false, erro: string }}
 */
export function validarValor(p, bruto) {
  const v = String(bruto ?? '').trim();
  switch (p.tipo) {
    case 'numero': {
      const n = Number(v);
      if (!v || !Number.isInteger(n)) return { ok: false, erro: `${p.nome}: informe um número inteiro.` };
      if (p.minimo != null && n < p.minimo) return { ok: false, erro: `${p.nome}: o mínimo é ${p.minimo}.` };
      if (p.maximo != null && n > p.maximo) return { ok: false, erro: `${p.nome}: o máximo é ${p.maximo}.` };
      return { ok: true, valor: String(n) };
    }
    case 'booleano':
      return { ok: true, valor: ['on', '1', 'true', 'sim'].includes(v.toLowerCase()) ? 'true' : 'false' };
    case 'texto':
    case 'texto_longo': {
      const max = p.tipo === 'texto' ? TAMANHO_TEXTO : TAMANHO_TEXTO_LONGO;
      if (v.length > max) return { ok: false, erro: `${p.nome}: no máximo ${max} caracteres.` };
      return { ok: true, valor: v };
    }
    default:
      return { ok: false, erro: `${p.nome}: tipo desconhecido.` };
  }
}

/**
 * Valor guardado convertido no tipo. Guardado inválido (editado à mão no banco, limites que mudaram)
 * volta ao padrão: uma configuração ruim não pode derrubar o site.
 * @param {Pick<Parametro, 'tipo' | 'minimo' | 'maximo' | 'nome' | 'valor' | 'padrao'>} p
 * @returns {number | string | boolean}
 */
export function valorDe(p) {
  const r = validarValor(p, p.valor);
  const texto = r.ok ? r.valor : p.padrao;
  if (p.tipo === 'numero') return Number(texto);
  if (p.tipo === 'booleano') return texto === 'true';
  return texto;
}
