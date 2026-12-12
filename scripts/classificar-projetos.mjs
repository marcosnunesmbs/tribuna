// Etapa de classificação dos projetos: o motor do robô (configuracoes.robo) sugere temas para os projetos ainda
// não classificados. Roda no fim das rotinas de votações e de pauta (coleta-votacoes.mjs) e pelo botão do painel.
// Recebe a conexão pronta. A sugestão fica em projetos.ia_*; só vale depois do admin (ver projetos-ia.mjs).
import { MOTORES, modeloEfetivo, perguntar, rotuloMotor } from './ia.mjs';
import { ESQUEMA_PROJETO, classificarPorPalavras, conferirClassificacao, montarPromptProjeto } from './projetos-ia.mjs';
import { perguntaRastreada } from './rastreio-ia.mjs';
import { carregarPrecos, gravarUso } from './uso-ia.mjs';

export const LIMITE_POR_ROTINA = 20;
const ERROS_SEGUIDOS = 3; // motor fora do ar: para em vez de errar em todos

/** Motor e modelo da configuração do robô de falas (o padrão é palavras-chave). @param {any} db */
export async function motorDoRobo(db) {
  const [[linha]] = await db.query(`SELECT valor FROM configuracoes WHERE chave = 'robo'`);
  const salvo = linha ? (typeof linha.valor === 'string' ? JSON.parse(linha.valor) : linha.valor) : {};
  const motor = salvo.motor in MOTORES ? salvo.motor : 'palavras-chave';
  return { motor, modelo: salvo.modelos?.[motor] ?? MOTORES[motor].modeloPadrao };
}

const lista = (/** @type {any} */ v) => (Array.isArray(v) ? v : typeof v === 'string' ? JSON.parse(v) : []);

/**
 * Classifica projetos: os de `ids` (botão do painel, mesmo já classificados) ou até `limite` ainda sem
 * classificação, primeiro os acompanhados e os da pauta. Erro numa chamada não para a etapa; o projeto fica
 * para a próxima.
 * @param {any} db
 * @param {{ ids?: number[] | null, limite?: number, log?: (t: string) => void, motor?: string, modelo?: string,
 *   pergunta?: typeof perguntar, tags?: string[] }} [opcoes] `tags`: vão para o trace do Langfuse (ex.: origem).
 */
export async function classificarProjetos(db, { ids = null, limite = LIMITE_POR_ROTINA, log = () => {}, pergunta = perguntar, tags = [], ...escolha } = {}) {
  const { motor, modelo } = escolha.motor ? { motor: escolha.motor, modelo: escolha.modelo ?? '' } : await motorDoRobo(db);
  const [projetos] = /** @type {any} */ (ids
    ? await db.query('SELECT id, sigla, numero, ano, apelido, ementa FROM projetos WHERE id IN (?)', [ids.length ? ids : [0]])
    : await db.query(
      `SELECT id, sigla, numero, ano, apelido, ementa FROM projetos WHERE classificado_em IS NULL
        ORDER BY acompanhar DESC, na_pauta_em IS NULL, na_pauta_em DESC, id DESC LIMIT ?`, [limite]));
  const conta = { feitos: 0, erros: 0, temasNovos: 0 };
  if (!projetos.length) return conta;

  const [temas] = /** @type {any} */ (await db.query('SELECT slug, nome, descricao, ementa, palavras_chave, ativo FROM temas'));
  const ativos = temas.filter((/** @type {any} */ t) => t.ativo)
    .map((/** @type {any} */ t) => ({ slug: t.slug, nome: t.nome, descricao: t.descricao, ementa: t.ementa, palavrasChave: lista(t.palavras_chave) }));
  const todos = temas.map((/** @type {any} */ t) => t.slug);
  const comIa = motor !== 'palavras-chave';
  const precos = comIa ? await carregarPrecos(db, motor, modelo, log) : {};
  const rotulo = rotuloMotor(motor, modeloEfetivo(motor, modelo));
  log(`Classificação de ${projetos.length} projeto(s) por ${rotulo}`);

  const sessao = `classificacao-${new Date().toISOString().slice(0, 19)}`;
  let seguidos = 0;
  for (const p of projetos) {
    const nome = `${p.sigla} ${p.numero}/${p.ano}`;
    try {
      let c;
      if (comIa) {
        // Langfuse: um trace "classificar-projeto" por projeto, todos da mesma rodada na mesma sessão.
        c = await perguntaRastreada({
          trace: 'classificar-projeto',
          geracao: 'sugerir-temas',
          motor, modelo, pergunta,
          prompt: montarPromptProjeto(p, ativos),
          esquema: ESQUEMA_PROJETO,
          entrada: { projeto: nome, apelido: p.apelido ?? undefined, ementa: p.ementa },
          aoUsar: async (/** @type {any} */ uso) => (await gravarUso(db, { projetoId: p.id, motor, modelo, uso, precos })
            .catch((/** @type {Error} */ e) => { log(`AVISO: custo da IA não gravado (${e.message})`); return null; }))?.custo,
          conferir: (/** @type {any} */ resposta) => conferirClassificacao(resposta, ativos, todos),
          sessionId: sessao,
          tags: ['projetos', ...tags],
          metadata: { projetoId: String(p.id), projeto: nome },
        });
      } else {
        c = classificarPorPalavras(p, ativos);
      }
      await db.query(
        'UPDATE projetos SET ia_temas = ?, ia_tema_novo = ?, ia_motivo = ?, ia_motor = ?, classificado_em = NOW() WHERE id = ?',
        [JSON.stringify(c.temas), c.temaNovo ? JSON.stringify(c.temaNovo) : null, c.motivo || null, rotulo, p.id]);
      conta.feitos++;
      if (c.temaNovo) conta.temasNovos++;
      seguidos = 0;
      log(`${nome}: ${c.temas.join(', ') || 'nenhum tema'}${c.temaNovo ? ` · tema novo sugerido: ${c.temaNovo.nome}` : ''}`);
    } catch (e) {
      conta.erros++;
      log(`Erro ao classificar ${nome}: ${/** @type {Error} */ (e).message}`);
      if (++seguidos >= ERROS_SEGUIDOS) {
        log('Classificação interrompida: erros seguidos do motor. Os projetos ficam para a próxima rotina.');
        break;
      }
    }
  }
  return conta;
}
