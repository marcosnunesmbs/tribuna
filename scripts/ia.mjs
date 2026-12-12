// Motores que escolhem o trecho. Cada um recebe o prompt e devolve o objeto da resposta
// (formato ESQUEMA_RESPOSTA); quem confere se o trecho é literal é conferirResposta (extrair.mjs).
//
//   palavras-chave  sem IA (escolherTrecho)
//   gemini          API do Google, chave em GEMINI_API_KEY
//   openrouter      API do OpenRouter, chave em OPENROUTER_API_KEY
//   claude          Claude Code instalado na máquina (`claude`), só em ambiente local
//   agy             Antigravity instalado na máquina (`agy`), só em ambiente local
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ESQUEMA_RESPOSTA, extrairJson } from './extrair.mjs';

export const MOTORES = {
  'palavras-chave': { nome: 'Palavras-chave (sem IA)', tipo: 'interno', modeloPadrao: '' },
  gemini: { nome: 'Gemini (Google)', tipo: 'api', chave: 'GEMINI_API_KEY', modeloPadrao: 'gemini-2.5-flash' },
  openrouter: { nome: 'OpenRouter', tipo: 'api', chave: 'OPENROUTER_API_KEY', modeloPadrao: 'google/gemini-2.5-flash' },
  claude: { nome: 'Claude Code (local)', tipo: 'cli', comando: 'claude', modeloPadrao: 'haiku' },
  agy: { nome: 'Antigravity (local)', tipo: 'cli', comando: 'agy', modeloPadrao: '' },
};

// Nome de modelo: vai como argumento (sem shell) ou na URL. O OpenRouter usa "~" em apelidos.
export const MODELO_VALIDO = /^[\w.:/@~-]{0,100}$/;

// Linha de comando só em ambiente local: em produção, só com IA_CLI=1.
export const cliLiberada = () => process.env.NODE_ENV !== 'production' || process.env.IA_CLI === '1';

const cacheCli = new Map();
// O comando existe e responde? Guarda a resposta por 5 minutos.
export async function cliInstalada(comando) {
  const guardado = cacheCli.get(comando);
  if (guardado && Date.now() - guardado.quando < 300_000) return guardado.ok;
  const ok = await rodar(comando, ['--version'], { timeoutMs: 15_000 }).then((r) => r.codigo === 0, () => false);
  cacheCli.set(comando, { ok, quando: Date.now() });
  return ok;
}

// Situação de cada motor, para o painel: { disponivel, motivo }.
/** @returns {Promise<Record<string, { disponivel: boolean, motivo: string }>>} */
export async function situacaoMotores() {
  /** @type {Record<string, { disponivel: boolean, motivo: string }>} */
  const saida = {};
  for (const [id, m] of Object.entries(MOTORES)) {
    if (m.tipo === 'interno') saida[id] = { disponivel: true, motivo: '' };
    else if (m.tipo === 'api') {
      saida[id] = process.env[m.chave]
        ? { disponivel: true, motivo: '' }
        : { disponivel: false, motivo: `Defina ${m.chave} no .env.local` };
    } else if (!cliLiberada()) saida[id] = { disponivel: false, motivo: 'Só em ambiente local (ou com IA_CLI=1)' };
    else {
      saida[id] = (await cliInstalada(m.comando))
        ? { disponivel: true, motivo: '' }
        : { disponivel: false, motivo: `Comando "${m.comando}" não encontrado nesta máquina` };
    }
  }
  return saida;
}

export const rotuloMotor = (motor, modelo) => (motor === 'palavras-chave' ? motor : `${motor}/${modelo || 'padrão'}`);

// Modelo que de fato vai na chamada (o padrão do motor quando nenhum foi escolhido). Vazio no agy sem modelo.
export const modeloEfetivo = (motor, modelo) => (modelo || MOTORES[motor]?.modeloPadrao || '').trim();

// Chama a IA. Devolve { resposta, uso }: a resposta já lida do JSON (ainda não conferida) e o uso
// normalizado { entrada, entradaCache, saida, raciocinio, custo, idExterno } (null se o motor não informa).
// `esquema`: formato da resposta ({ nome, json } em JSON Schema); sem ele, o da citação (ESQUEMA_RESPOSTA).
/** @param {string} motor @param {string} modelo @param {string} prompt @param {{ nome: string, json: any }} [esquema] */
export async function perguntar(motor, modelo, prompt, esquema = ESQUEMA_CITACAO) {
  const m = MOTORES[motor];
  if (!m || m.tipo === 'interno') throw new Error(`Motor sem IA: ${motor}`);
  const mod = modeloEfetivo(motor, modelo);
  if (!MODELO_VALIDO.test(mod)) throw new Error('Nome de modelo inválido.');
  if (motor === 'gemini') return gemini(mod, prompt, esquema);
  if (motor === 'openrouter') return openrouter(mod, prompt, esquema);
  if (!cliLiberada()) throw new Error('Motores de linha de comando só rodam em ambiente local.');
  if (motor === 'claude') return claude(mod, prompt, esquema);
  return antigravity(mod, prompt, esquema);
}

const ESQUEMA_CITACAO = { nome: 'citacao', json: ESQUEMA_RESPOSTA };

// O Gemini usa um subconjunto do OpenAPI no lugar do JSON Schema: tipos em maiúsculas, sem additionalProperties.
/** @param {any} j @returns {any} */
export function paraGemini(j) {
  const saida = /** @type {any} */ ({ type: String(j.type).toUpperCase() });
  if (j.description) saida.description = j.description;
  if (j.properties) {
    saida.properties = Object.fromEntries(Object.entries(j.properties).map(([k, v]) => [k, paraGemini(v)]));
    saida.propertyOrdering = Object.keys(j.properties);
  }
  if (j.required) saida.required = j.required;
  if (j.items) saida.items = paraGemini(j.items);
  return saida;
}

// Contagem de tokens: inteiro >= 0 (campo ausente vira 0).
const inteiro = (v) => Math.max(0, Math.trunc(Number(v)) || 0);

// ---------- APIs ----------

async function postar(url, cabecalhos, corpo, { tentativas = 3 } = {}) {
  for (let i = 1; ; i++) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...cabecalhos },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(120_000),
    });
    if (r.ok) return r.json();
    // Google e OpenRouter mandam { error: { message } }; o resto vira uma linha só, curta.
    const bruto = await r.text();
    let texto;
    try {
      texto = JSON.parse(bruto).error?.message ?? bruto;
    } catch {
      texto = bruto;
    }
    texto = String(texto).replace(/\s+/g, ' ').trim().slice(0, 300);
    // Limite de uso ou instabilidade: espera e tenta de novo.
    if (i < tentativas && (r.status === 429 || r.status >= 500)) {
      await new Promise((ok) => setTimeout(ok, 15_000 * i));
      continue;
    }
    throw new Error(`HTTP ${r.status}: ${texto}`);
  }
}


async function gemini(modelo, prompt, esquema) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) throw new Error('GEMINI_API_KEY não definida.');
  const r = await postar(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`,
    { 'x-goog-api-key': chave },
    {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: paraGemini(esquema.json), temperature: 0.2 },
    },
  );
  const texto = r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  if (!texto) throw new Error(`Gemini sem resposta (${r.candidates?.[0]?.finishReason ?? r.promptFeedback?.blockReason ?? 'motivo desconhecido'}).`);
  // promptTokenCount já inclui o que veio do cache. Sem custo: calculado pelo catálogo (custo.mjs).
  const u = r.usageMetadata;
  const uso = u
    ? {
      entrada: inteiro(u.promptTokenCount), entradaCache: inteiro(u.cachedContentTokenCount),
      saida: inteiro(u.candidatesTokenCount), raciocinio: inteiro(u.thoughtsTokenCount),
      custo: null, idExterno: r.responseId ?? null,
    }
    : null;
  return { resposta: extrairJson(texto), uso };
}

async function openrouter(modelo, prompt, esquema) {
  const chave = process.env.OPENROUTER_API_KEY;
  if (!chave) throw new Error('OPENROUTER_API_KEY não definida.');
  const r = await postar(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      authorization: `Bearer ${chave}`,
      'X-Title': 'Tribuna',
      ...(process.env.SITE_URL ? { 'HTTP-Referer': process.env.SITE_URL } : {}),
    },
    {
      model: modelo,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_schema', json_schema: { name: esquema.nome, strict: true, schema: esquema.json } },
      temperature: 0.2,
      usage: { include: true }, // garante usage.cost na resposta
    },
  );
  const texto = r.choices?.[0]?.message?.content;
  if (!texto) throw new Error(`OpenRouter sem resposta${r.error?.message ? `: ${r.error.message}` : '.'}`);
  const u = r.usage;
  const uso = u
    ? {
      entrada: inteiro(u.prompt_tokens), entradaCache: inteiro(u.prompt_tokens_details?.cached_tokens),
      // completion_tokens já inclui o raciocínio; separado aqui para não cobrar duas vezes.
      saida: Math.max(0, inteiro(u.completion_tokens) - inteiro(u.completion_tokens_details?.reasoning_tokens)),
      raciocinio: inteiro(u.completion_tokens_details?.reasoning_tokens),
      custo: Number.isFinite(Number(u.cost)) && u.cost != null ? Number(u.cost) : null,
      idExterno: r.id ?? null,
    }
    : null;
  return { resposta: extrairJson(texto), uso };
}

// ---------- Linha de comando ----------

// Roda um comando sem shell, com tempo-limite. Devolve { codigo, saida, erro }.
function rodar(comando, args, { cwd, entrada, timeoutMs = 300_000 } = {}) {
  return new Promise((resolver, rejeitar) => {
    const p = spawn(comando, args, { cwd, windowsHide: true, stdio: [entrada == null ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
    let saida = '';
    let erro = '';
    const relogio = setTimeout(() => {
      p.kill();
      rejeitar(new Error(`"${comando}" passou de ${Math.round(timeoutMs / 1000)} s sem responder.`));
    }, timeoutMs);
    p.stdout.on('data', (d) => (saida += d));
    p.stderr.on('data', (d) => (erro += d));
    p.on('error', (e) => {
      clearTimeout(relogio);
      rejeitar(e.code === 'ENOENT' ? new Error(`Comando "${comando}" não encontrado.`) : e);
    });
    p.on('close', (codigo) => {
      clearTimeout(relogio);
      resolver({ codigo, saida, erro });
    });
    if (entrada != null) p.stdin.end(entrada);
  });
}

// Cada chamada roda numa pasta vazia e temporária: a CLI não vê o projeto nem arquivos de ninguém.
async function emPastaVazia(f) {
  const pasta = await mkdtemp(join(tmpdir(), 'tribuna-ia-'));
  try {
    return await f(pasta);
  } finally {
    await rm(pasta, { recursive: true, force: true }).catch(() => {});
  }
}

// Claude Code: prompt pela entrada padrão, sem ferramentas, sem guardar sessão.
async function claude(modelo, prompt, esquema) {
  return emPastaVazia(async (cwd) => {
    const args = ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(esquema.json),
      '--no-session-persistence', '--tools', ''];
    if (modelo) args.push('--model', modelo);
    const r = await rodar('claude', args, { cwd, entrada: prompt });
    let j;
    try {
      j = JSON.parse(r.saida);
    } catch {
      throw new Error(`claude terminou com código ${r.codigo}: ${(r.erro || r.saida).slice(0, 300)}`);
    }
    if (j.is_error) throw new Error(`claude: ${String(j.result ?? j.subtype).slice(0, 300)}`);
    // input_tokens não inclui o cache no formato da Anthropic: soma para ficar como os outros.
    const u = j.usage;
    const cache = inteiro(u?.cache_read_input_tokens);
    const uso = u
      ? {
        entrada: inteiro(u.input_tokens) + inteiro(u.cache_creation_input_tokens) + cache, entradaCache: cache,
        saida: inteiro(u.output_tokens), raciocinio: 0,
        custo: Number.isFinite(Number(j.total_cost_usd)) && j.total_cost_usd != null ? Number(j.total_cost_usd) : null,
        idExterno: j.session_id ?? null,
      }
      : null;
    return { resposta: j.structured_output ?? extrairJson(j.result), uso };
  });
}

// Antigravity: o -p exige o texto na linha de comando, que no Windows tem limite de tamanho.
// Por isso a fala vai num arquivo da pasta temporária e o prompt manda ler o arquivo.
async function antigravity(modelo, prompt, esquema) {
  return emPastaVazia(async (cwd) => {
    await writeFile(join(cwd, 'entrada.md'), prompt, 'utf8');
    const args = ['--output-format', 'json', '--json-schema', JSON.stringify(esquema.json)];
    if (modelo) args.push('--model', modelo);
    args.push('-p=Leia o arquivo entrada.md desta pasta e siga as instruções dele. Não crie nem altere arquivos.');
    const r = await rodar('agy', args, { cwd });
    let j;
    try {
      j = JSON.parse(r.saida);
    } catch {
      throw new Error(`agy terminou com código ${r.codigo}: ${(r.erro || r.saida).slice(0, 300)}`);
    }
    if (j.status !== 'SUCCESS') throw new Error(`agy: ${String(j.error || j.status).slice(0, 300)}`);
    return { resposta: j.structured_output ?? extrairJson(j.response), uso: null }; // a CLI não informa uso
  });
}

// ---------- Modelos (preenchimento automático no painel) ----------
// Cada lista fica guardada por 1 hora. Falhou? Devolve [] e o campo continua livre para digitar.

// O Claude Code não tem comando que liste modelos: aceita apelidos e nomes completos.
const MODELOS_CLAUDE = [
  { id: 'haiku', nome: 'Haiku (apelido, mais rápido e barato)' },
  { id: 'sonnet', nome: 'Sonnet (apelido)' },
  { id: 'opus', nome: 'Opus (apelido, mais caro)' },
  { id: 'claude-haiku-5-5', nome: 'Claude Haiku 5.5' },
  { id: 'claude-sonnet-5-5', nome: 'Claude Sonnet 5.5' },
  { id: 'claude-opus-5-5', nome: 'Claude Opus 5.5' },
  { id: 'claude-fable-5-2', nome: 'Claude Fable 5.2' },
];

async function modelosAgy() {
  const r = await rodar('agy', ['models'], { timeoutMs: 60_000 });
  if (r.codigo !== 0) return [];
  return r.saida
    .split(/\r?\n/)
    .map((l) => l.split('\t'))
    .filter((p) => p.length >= 2 && /^[\w.:/@-]+$/.test(p[0].trim()))
    .map(([id, nome]) => ({ id: id.trim(), nome: nome.trim() }));
}

async function modelosGemini() {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) return [];
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
    headers: { 'x-goog-api-key': chave },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent') && /gemini/i.test(m.name))
    .map((m) => ({ id: m.name.replace(/^models\//, ''), nome: m.displayName ?? '' }));
}

// Catálogo público do OpenRouter (modelos e preços), guardado 1 h em memória. Serve à lista de
// modelos do painel e ao custo do Gemini (custo.mjs). Lança erro se não conseguir buscar.
let catalogoGuardado = null;
export async function catalogoOpenrouter() {
  if (catalogoGuardado && Date.now() - catalogoGuardado.quando < 3_600_000) return catalogoGuardado.dados;
  const r = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`catálogo do OpenRouter respondeu HTTP ${r.status}`);
  const dados = (await r.json()).data;
  if (!Array.isArray(dados) || !dados.length) throw new Error('catálogo do OpenRouter vazio');
  catalogoGuardado = { dados, quando: Date.now() };
  return dados;
}

// Lista pública do OpenRouter; só modelos que aceitam resposta em JSON estruturado.
async function modelosOpenrouter() {
  return (await catalogoOpenrouter())
    .filter((m) => m.supported_parameters?.some((p) => p === 'structured_outputs' || p === 'response_format'))
    .map((m) => {
      const preco = Number(m.pricing?.prompt) * 1e6;
      return { id: m.id, nome: `${m.name ?? m.id}${Number.isFinite(preco) ? ` · US$ ${preco.toFixed(2)}/M entrada` : ''}` };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

const cacheModelos = new Map();
/** @returns {Promise<{ id: string, nome: string }[]>} */
export async function listarModelos(motor) {
  const guardado = cacheModelos.get(motor);
  if (guardado && Date.now() - guardado.quando < 3_600_000) return guardado.lista;
  let lista = [];
  try {
    if (motor === 'claude') lista = MODELOS_CLAUDE;
    else if (motor === 'agy') lista = cliLiberada() ? await modelosAgy() : [];
    else if (motor === 'gemini') lista = await modelosGemini();
    else if (motor === 'openrouter') lista = await modelosOpenrouter();
  } catch {
    lista = [];
  }
  // Lista vazia não fica guardada: tenta de novo na próxima abertura do painel.
  if (lista.length) cacheModelos.set(motor, { lista, quando: Date.now() });
  return lista;
}
