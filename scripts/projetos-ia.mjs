// Temas de um projeto pela IA (funções puras, testadas em projetos-ia.test.mjs). A IA escolhe entre os temas
// ativos e, quando nenhum serve, pode sugerir um tema novo. Nada disso vale sozinho: o admin aprova no painel,
// e o tema novo só é criado quando ele salva o projeto como acompanhado.
import { classificar, normalizar } from './extrair.mjs';

export const MAX_TEMAS = 3;
export const MAX_PALAVRAS = 12;
const LIMITE_EMENTA = 3000;

/** "Educação Pública" -> "educacao-publica" (o mesmo slugificar de lib/site.ts). */
export const slugTema = (/** @type {string} */ s) =>
  normalizar(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export const ESQUEMA_PROJETO = {
  nome: 'temas_do_projeto',
  json: {
    type: 'object',
    properties: {
      temas: { type: 'array', items: { type: 'string' }, description: `até ${MAX_TEMAS} slugs da lista de temas` },
      temaNovo: {
        type: 'object',
        description: 'sugestão de tema novo, só quando nenhum tema da lista serve',
        properties: {
          sugerir: { type: 'boolean' },
          nome: { type: 'string', description: 'nome curto, ex.: "Economia digital"; vazio se sugerir=false' },
          descricao: { type: 'string', description: 'uma frase sobre o que o tema cobre; vazio se sugerir=false' },
          palavrasChave: { type: 'array', items: { type: 'string' }, description: 'de 3 a 10 palavras ou expressões' },
        },
        required: ['sugerir', 'nome', 'descricao', 'palavrasChave'],
        additionalProperties: false,
      },
      motivo: { type: 'string', description: 'por que esses temas, em até 200 caracteres' },
    },
    required: ['temas', 'temaNovo', 'motivo'],
    additionalProperties: false,
  },
};

/**
 * @typedef {{ slug: string, nome: string, descricao?: string | null, ementa?: string | null, palavrasChave: string[] }} TemaIa
 * @typedef {{ sigla: string, numero: number, ano: number, apelido?: string | null, ementa?: string | null }} ProjetoIa
 * @typedef {{ nome: string, slug: string, descricao: string, palavrasChave: string[] }} TemaNovo
 * @typedef {{ temas: string[], temaNovo: TemaNovo | null, motivo: string }} Classificacao
 */

/** @param {ProjetoIa} p @param {TemaIa[]} temas */
export function montarPromptProjeto(p, temas) {
  const lista = temas.map((t) => {
    const partes = [`- ${t.slug}: ${t.nome}`];
    if (t.descricao) partes.push(`  Descrição: ${t.descricao}`);
    if (t.ementa) partes.push(`  Ementa: ${t.ementa}`);
    if (t.palavrasChave?.length) partes.push(`  Palavras-chave: ${t.palavrasChave.join(', ')}`);
    return partes.join('\n');
  }).join('\n');
  const ementa = (p.ementa ?? '').slice(0, LIMITE_EMENTA) || '(sem ementa)';
  return `Você classifica projetos de lei para a Tribuna, um feed apartidário sobre o Congresso brasileiro.
O resultado é uma sugestão revisada por uma pessoa antes de valer.

Escolha os temas da lista abaixo que o projeto trata de fato (o assunto principal, não menções de passagem).

Regras:
1. Em "temas", use só slugs da lista, no máximo ${MAX_TEMAS}, do mais ao menos central. Use as descrições e as
   palavras-chave de cada tema para decidir.
2. Se nenhum tema da lista servir para o assunto principal, sugira UM tema novo em "temaNovo" (sugerir=true):
   nome curto e geral, que sirva para outros projetos e falas (ex.: "Economia digital", não "CIDE das big techs"),
   uma frase de descrição e de 3 a 10 palavras-chave que apareceriam num discurso sobre o assunto.
   Se algum tema da lista servir, responda sugerir=false, nome "", descricao "" e palavrasChave [].
3. Seja imparcial: classifique pelo assunto, nunca pela opinião ou pelo autor.

Temas:
${lista || '(nenhum tema ativo)'}

Projeto: ${p.sigla} ${p.numero}/${p.ano}${p.apelido ? ` ("${p.apelido}")` : ''}
Ementa oficial:
<<<EMENTA
${ementa}
EMENTA>>>

Responda só com JSON no formato {"temas": [string], "temaNovo": {"sugerir": boolean, "nome": string, "descricao": string, "palavrasChave": [string]}, "motivo": string}.`;
}

const texto = (/** @type {unknown} */ v, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Confere a resposta: só slugs ativos (até MAX_TEMAS, sem repetir); tema novo com nome e palavras-chave, e cujo
 * slug ainda não existe. Tema novo igual a um tema ativo vira esse tema; igual a um inativo, é deixado de lado.
 * @param {any} resposta @param {TemaIa[]} ativos @param {string[]} todosOsSlugs slugs de todos os temas (ativos ou não)
 * @returns {Classificacao}
 */
export function conferirClassificacao(resposta, ativos, todosOsSlugs) {
  const r = resposta && typeof resposta === 'object' ? resposta : {};
  const slugsAtivos = new Set(ativos.map((t) => t.slug));
  const temas = [...new Set((Array.isArray(r.temas) ? r.temas : []).map((s) => texto(s, 80)))]
    .filter((s) => slugsAtivos.has(s));
  let temaNovo = null;
  const n = r.temaNovo;
  if (n && n.sugerir) {
    const nome = texto(n.nome, 80);
    const slug = slugTema(nome);
    const palavras = [...new Set((Array.isArray(n.palavrasChave) ? n.palavrasChave : []).map((p) => texto(p, 60)).filter(Boolean))]
      .slice(0, MAX_PALAVRAS);
    if (slug && palavras.length) {
      if (slugsAtivos.has(slug)) temas.push(slug);
      else if (!todosOsSlugs.includes(slug)) temaNovo = { nome, slug, descricao: texto(n.descricao, 300), palavrasChave: palavras };
    }
  }
  return { temas: [...new Set(temas)].slice(0, MAX_TEMAS), temaNovo, motivo: texto(r.motivo, 500) };
}

/**
 * Motor "palavras-chave" (sem IA): temas cujas palavras aparecem na ementa ou no apelido. Nunca sugere tema novo.
 * @param {ProjetoIa} p @param {TemaIa[]} ativos @returns {Classificacao}
 */
export function classificarPorPalavras(p, ativos) {
  const temas = classificar(`${p.apelido ?? ''}\n${p.ementa ?? ''}`, ativos.map((t) => ({ ...t, ativo: true })));
  return { temas: temas.slice(0, MAX_TEMAS), temaNovo: null, motivo: temas.length ? 'Palavras-chave na ementa.' : 'Nenhuma palavra-chave de tema ativo na ementa.' };
}

/**
 * Palavras-chave digitadas pelo admin ("a, b; c" ou uma por linha) -> lista limpa.
 * @param {string} s
 */
export const lerPalavras = (s) =>
  [...new Set(String(s ?? '').split(/[,;\n]/).map((p) => texto(p, 60)).filter(Boolean))].slice(0, 30);
