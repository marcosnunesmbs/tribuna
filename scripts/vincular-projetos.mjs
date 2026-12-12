// Vincular citações publicadas a projetos acompanhados (ação do admin em /admin/projetos). A IA lê o trecho e o
// parágrafo de várias citações por pergunta e diz de quais projetos cada uma trata. Só acrescenta vínculos
// (origem 'ia'); nunca tira. Cada citação conferida ganha `projetos_conferidos_em`, para não pagar de novo.
// Funções puras testadas em vincular-projetos.test.mjs; o executor recebe a conexão pronta.
import { perguntar, modeloEfetivo, rotuloMotor } from './ia.mjs';
import { carregarProjetosAcompanhados, projetosPorTexto } from './selecao.mjs';
import { perguntaRastreada } from './rastreio-ia.mjs';
import { carregarPrecos, gravarUso } from './uso-ia.mjs';

export const TRAVA_VINCULO = 'tribuna_vinculo';
export const POR_PERGUNTA = 10;
export const MAX_POR_EXECUCAO = 500;
const LIMITE_PARAGRAFO = 1500;
const LIMITE_EMENTA = 400;

export const ESQUEMA_VINCULO = {
  nome: 'vinculos',
  json: {
    type: 'object',
    properties: {
      itens: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            citacao: { type: 'string', description: 'número da citação na lista' },
            projetos: { type: 'array', items: { type: 'string' }, description: 'identificadores dos projetos de que ela trata' },
          },
          required: ['citacao', 'projetos'],
          additionalProperties: false,
        },
      },
    },
    required: ['itens'],
    additionalProperties: false,
  },
};

/**
 * @param {{ chave: string, parlamentar: string, data: string, trecho: string, contexto: string }[]} citacoes
 * @param {{ slug: string, sigla: string, numero: number, ano: number, apelido?: string | null, resumo?: string | null, ementa?: string | null }[]} projetos
 */
export function montarPromptVinculo(citacoes, projetos) {
  const lista = projetos.map((p) => {
    const partes = [`- ${p.slug}: ${p.sigla} ${p.numero}/${p.ano}${p.apelido ? ` ("${p.apelido}")` : ''}`];
    if (p.resumo) partes.push(`  Resumo: ${p.resumo.slice(0, LIMITE_EMENTA)}`);
    if (p.ementa) partes.push(`  Ementa: ${p.ementa.length > LIMITE_EMENTA ? `${p.ementa.slice(0, LIMITE_EMENTA)}…` : p.ementa}`);
    return partes.join('\n');
  }).join('\n');
  const blocos = citacoes.map((c) => {
    const paragrafo = c.contexto && c.contexto !== c.trecho ? c.contexto.slice(0, LIMITE_PARAGRAFO) : '';
    return `[${c.chave}] ${c.parlamentar}, ${c.data}
Trecho: «${c.trecho}»${paragrafo ? `\nParágrafo: «${paragrafo}»` : ''}`;
  }).join('\n\n');
  return `Você liga citações de parlamentares a projetos em discussão no Congresso, para a Tribuna, um feed apartidário.
O resultado é conferido por uma pessoa.

Para cada citação, diga de quais projetos da lista ela trata de fato.

Regras:
1. Ligue só quando o trecho ou o parágrafo citam o projeto pelo número ou pelo apelido, ou falam de um ponto
   específico dele (algo que está no resumo ou na ementa, como uma medida concreta). Assunto apenas parecido ou
   geral ("ajuste fiscal", "reforma") não basta.
2. Use só identificadores da lista. Na dúvida, não ligue: responda projetos [].
3. Responda um item para cada citação, com o número dela entre colchetes.

Projetos:
${lista}

Citações:
${blocos}

Responda só com JSON no formato {"itens": [{"citacao": string, "projetos": [string]}]}.`;
}

/**
 * Confere a resposta: só citações pedidas e projetos da lista, sem repetir.
 * @param {any} resposta @param {string[]} chaves @param {string[]} slugs
 * @returns {Map<string, string[]>} chave da citação -> projetos
 */
export function conferirVinculo(resposta, chaves, slugs) {
  const saida = new Map();
  const itens = Array.isArray(resposta?.itens) ? resposta.itens : [];
  for (const it of itens) {
    const chave = String(it?.citacao ?? '').replace(/[[\]\s]/g, '');
    if (!chaves.includes(chave)) continue;
    const projetos = [...new Set((Array.isArray(it.projetos) ? it.projetos : []).map(String))].filter((s) => slugs.includes(s));
    saida.set(chave, [...new Set([...(saida.get(chave) ?? []), ...projetos])]);
  }
  return saida;
}

/**
 * Confere citações publicadas: as ainda não conferidas (ou todas, com `todas`), da fala mais recente para a mais
 * antiga, dentro de `dias` (null = sem limite), até MAX_POR_EXECUCAO. Palavras-chave: só o vínculo por texto.
 * @param {any} db
 * @param {{ motor: string, modelo?: string, dias?: number | null, todas?: boolean, log?: (t: string) => void,
 *   pergunta?: typeof perguntar }} opcoes
 */
export async function vincularCitacoes(db, { motor, modelo = '', dias = 30, todas = false, log = () => {}, pergunta = perguntar }) {
  const conta = { conferidas: 0, ligadas: 0, erros: 0, vinculos: /** @type {{ citacao: string, projeto: number }[]} */ ([]) };
  const projetos = await carregarProjetosAcompanhados(db);
  if (!projetos.length) {
    log('Nenhum projeto acompanhado: nada a vincular.');
    return conta;
  }
  const onde = ["c.status = 'publicada'"];
  const valores = [];
  if (!todas) onde.push('c.projetos_conferidos_em IS NULL');
  if (dias) onde.push('f.data >= DATE_SUB(CURDATE(), INTERVAL ? DAY)'), valores.push(dias);
  const [citacoes] = await db.query(
    `SELECT c.id, c.trecho, c.contexto, p.nome AS parlamentar, DATE_FORMAT(f.data, '%d/%m/%Y') AS data
       FROM citacoes c JOIN falas f ON f.id = c.fala_id JOIN parlamentares p ON p.id = f.parlamentar_id
      WHERE ${onde.join(' AND ')} ORDER BY f.data DESC LIMIT ?`, [...valores, MAX_POR_EXECUCAO]);
  const comIa = motor !== 'palavras-chave';
  log(`${citacoes.length} citação(ões) publicada(s) para conferir contra ${projetos.length} projeto(s), por ${comIa ? rotuloMotor(motor, modeloEfetivo(motor, modelo)) : 'texto (sem IA)'}`);
  if (!citacoes.length) return conta;
  const idDe = new Map(projetos.map((p) => [p.slug, p.id]));
  const slugs = projetos.map((p) => p.slug);
  const precos = comIa ? await carregarPrecos(db, motor, modelo, log) : {};

  const sessao = `vinculo-${new Date().toISOString().slice(0, 19)}`;
  let seguidos = 0;
  for (let i = 0; i < citacoes.length; i += POR_PERGUNTA) {
    const lote = citacoes.slice(i, i + POR_PERGUNTA).map((c, j) => ({ ...c, chave: String(j + 1) }));
    try {
      let daIa = new Map();
      if (comIa) {
        // Langfuse: um trace "vincular-citacoes" por lote, a rodada inteira na mesma sessão.
        daIa = await perguntaRastreada({
          trace: 'vincular-citacoes',
          geracao: 'ligar-projetos',
          motor, modelo, pergunta,
          prompt: montarPromptVinculo(lote, projetos),
          esquema: ESQUEMA_VINCULO,
          entrada: { citacoes: lote.map((c) => ({ id: c.id, parlamentar: c.parlamentar, data: c.data, trecho: c.trecho })), projetos: slugs },
          aoUsar: async (uso) => (await gravarUso(db, { motor, modelo, uso, precos })
            .catch((e) => { log(`AVISO: custo da IA não gravado (${e.message})`); return null; }))?.custo,
          conferir: (resposta) => conferirVinculo(resposta, lote.map((c) => c.chave), slugs),
          saida: (m) => Object.fromEntries(lote.map((c) => [`citacao ${c.id}`, m.get(c.chave) ?? []])),
          sessionId: sessao,
          tags: ['vinculo'],
          metadata: { lote: String(i / POR_PERGUNTA + 1) },
        });
      }
      for (const c of lote) {
        const achados = new Set([...(daIa.get(c.chave) ?? []), ...projetosPorTexto(c, projetos)]);
        for (const slug of achados) {
          const [r] = await db.query("INSERT IGNORE INTO citacao_projetos (citacao_id, projeto_id, origem) VALUES (?, ?, 'ia')", [c.id, idDe.get(slug)]);
          if (r.affectedRows) {
            conta.ligadas++;
            conta.vinculos.push({ citacao: c.id, projeto: idDe.get(slug) });
            log(`${c.parlamentar} ${c.data} → ${slug}`);
          }
        }
        await db.query('UPDATE citacoes SET projetos_conferidos_em = NOW() WHERE id = ?', [c.id]);
        conta.conferidas++;
      }
      seguidos = 0;
    } catch (e) {
      conta.erros++;
      log(`Erro num lote de ${lote.length}: ${/** @type {Error} */ (e).message}`);
      if (++seguidos >= 3) {
        log('Interrompido: três erros seguidos do motor. As citações que faltam ficam para a próxima vez.');
        break;
      }
    }
  }
  log(`Fim: ${conta.conferidas} conferidas, ${conta.ligadas} vínculo(s) novo(s), ${conta.erros} erro(s).`);
  return conta;
}
