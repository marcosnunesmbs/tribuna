// Coleta de votações do Plenário: busca nas duas Casas, liga cada votação ao projeto, grava votação,
// votos e orientações (uma transação por votação) e cria o resultado pendente quando cabe.
// Também as rotinas de pauta do dia e de situação dos projetos acompanhados.
// Recebe a conexão pronta (terminal: votacoes-terminal.mjs; site: lib/votacoes.ts). Uma rotina por vez,
// pela trava GET_LOCK('tribuna_votacoes'), que nunca espera a do robô de falas.
import { classificarProjetos } from './classificar-projetos.mjs';
import * as camara from './votacoes-camara.mjs';
import * as senado from './votacoes-senado.mjs';
import {
  TIPOS_PROJETO, classificar, guardaVotos, normalizarVoto, placar, projetoCitado, quorum, tituloResultado, turno,
} from './votacoes.mjs';

export const TRAVA = 'tribuna_votacoes';
const FONTES = { camara, senado };

/** @typedef {'manual' | 'agendada' | 'terminal'} Origem */
/** @typedef {import('mysql2/promise').Connection} Conexao */

const hojeBrasilia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const mesmo = (/** @type {any} */ a, /** @type {any} */ b) => a.sigla === b.sigla && a.numero === b.numero && a.ano === b.ano;

/**
 * Roda `f` com a trava e um registro em `coletas_votacoes`. Sem a trava (outra rotina rodando), devolve
 * 'ocupado' sem registrar nada.
 * @template T
 * @param {Conexao} db
 * @param {{ origem: Origem, rotina: 'votacoes' | 'pauta' | 'situacao', de?: string | null, ate?: string | null,
 *   log?: (t: string) => void }} opcoes
 * @param {(ctx: { log: (t: string) => void, conta: { novas: number, votos: number, erros: number } }) => Promise<T>} f
 */
async function comTrava(db, { origem, rotina, de = null, ate = null, log = () => {} }, f) {
  await db.query(`SET time_zone = '-03:00'`); // horários em Brasília, como o resto do banco
  const [[{ ok }]] = /** @type {any} */ (await db.query('SELECT GET_LOCK(?, 0) AS ok', [TRAVA]));
  if (ok !== 1) return /** @type {const} */ ('ocupado');
  const linhas = /** @type {string[]} */ ([]);
  const conta = { novas: 0, votos: 0, erros: 0 };
  const escrever = (/** @type {string} */ t) => { linhas.push(t); log(t); };
  let id = 0;
  try {
    const [r] = /** @type {any} */ (await db.query(
      'INSERT INTO coletas_votacoes (origem, rotina, de, ate, inicio) VALUES (?, ?, ?, ?, NOW())', [origem, rotina, de, ate]));
    id = r.insertId;
    let status = 'ok';
    try {
      await f({ log: escrever, conta });
    } catch (e) {
      status = 'erro';
      conta.erros++;
      escrever(`Erro: ${/** @type {Error} */ (e).message}`);
    }
    await db.query(
      'UPDATE coletas_votacoes SET fim = NOW(), status = ?, novas = ?, votos = ?, erros = ?, log = ? WHERE id = ?',
      [status, conta.novas, conta.votos, conta.erros, linhas.join('\n'), id]);
    return { id, status, ...conta };
  } finally {
    await db.query('SELECT RELEASE_LOCK(?)', [TRAVA]).catch(() => {});
  }
}

// ---------- Projetos ----------

/**
 * Id do projeto, criando-o com os dados das duas Casas quando ainda não existe. Ids de cada Casa que
 * faltavam são completados.
 * @param {Conexao} db @param {{ sigla: string, numero: number, ano: number }} ref
 * @param {{ idCamara?: number | null, idSenado?: number | null }} ids
 * @param {(t: string) => void} log
 */
export async function garantirProjeto(db, ref, ids, log) {
  const [[existe]] = /** @type {any} */ (await db.query(
    'SELECT id, id_camara, id_senado FROM projetos WHERE sigla = ? AND numero = ? AND ano = ?', [ref.sigla, ref.numero, ref.ano]));
  if (existe) {
    if ((ids.idCamara && !existe.id_camara) || (ids.idSenado && !existe.id_senado)) {
      await db.query('UPDATE projetos SET id_camara = COALESCE(id_camara, ?), id_senado = COALESCE(id_senado, ?) WHERE id = ?',
        [ids.idCamara ?? null, ids.idSenado ?? null, existe.id]);
    }
    return /** @type {number} */ (existe.id);
  }
  const nome = `${ref.sigla} ${ref.numero}/${ref.ano}`;
  const [c, s] = await Promise.all([
    camara.proposicaoCamara({ ...ref, idCasa: ids.idCamara ?? null }).catch((e) => { log(`${nome}: Câmara sem dados (${e.message})`); return null; }),
    senado.processoSenado(ref).catch((e) => { log(`${nome}: Senado sem dados (${e.message})`); return null; }),
  ]);
  await db.query(
    `INSERT IGNORE INTO projetos (sigla, numero, ano, apelido, ementa, autoria, casa_origem, id_camara, id_senado,
       situacao_camara, situacao_senado, situacao_em, url_teor, apresentado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
    [ref.sigla, ref.numero, ref.ano, s?.apelido ?? null, c?.ementa ?? s?.ementa ?? null, c?.autoria ?? s?.autoria ?? null,
      s?.casaOrigem ?? c?.casaOrigem ?? null, c?.idCamara ?? ids.idCamara ?? null, s?.idSenado ?? ids.idSenado ?? null,
      c?.situacao ?? null, s?.situacao ?? null, c?.urlTeor ?? null, c?.apresentadoEm ?? s?.apresentadoEm ?? null]);
  log(`Projeto novo: ${nome}${s?.apelido ? ` (${s.apelido})` : ''}`);
  const [[criado]] = /** @type {any} */ (await db.query(
    'SELECT id FROM projetos WHERE sigla = ? AND numero = ? AND ano = ?', [ref.sigla, ref.numero, ref.ano]));
  return /** @type {number} */ (criado.id);
}

// ---------- Gravação de uma votação ----------

/**
 * Grava (ou atualiza) uma votação. Devolve null quando ela não tem projeto de mérito (fica de fora).
 * @param {Conexao} db @param {import('./votacoes.mjs').VotacaoColetada} v @param {(t: string) => void} log
 */
export async function gravarVotacao(db, v, log) {
  // Projeto: o citado na descrição vale mais que o registrado pela Casa (apensação).
  const citado = projetoCitado(v.descricao);
  const registrado = v.projeto;
  const ref = citado && TIPOS_PROJETO.includes(citado.sigla) ? citado : registrado;
  if (!ref) return null;
  const doRegistro = registrado && mesmo(ref, registrado);
  const revisar = Boolean((citado && registrado && !mesmo(citado, registrado)) || /** @type {any} */ (v).apensada);
  const idCasa = doRegistro ? registrado.idCasa : null;
  const projetoId = await garantirProjeto(db, ref, v.casa === 'camara' ? { idCamara: idCasa } : { idSenado: idCasa }, log);

  // Um voto por parlamentar (a lista de ausentes nunca repete quem votou, mas a API pode repetir).
  const votos = [...new Map(v.votos.map((x) => [x.parlamentarId, { ...x, voto: normalizarVoto(x.votoOficial) }])).values()];
  const p = placar(votos);
  if (v.totais) Object.assign(p, v.totais);
  const tipo = classificar(v.descricao);

  await db.beginTransaction();
  try {
    const [[antes]] = /** @type {any} */ (await db.query('SELECT id FROM votacoes WHERE casa = ? AND id_oficial = ?', [v.casa, v.idOficial]));
    const [r] = /** @type {any} */ (await db.query(
      `INSERT INTO votacoes (casa, id_oficial, projeto_id, data_hora, descricao, tipo, revisar, turno, nominal, secreta,
         aprovada, sim, nao, abstencao, obstrucao, outros, ausentes, quorum, link_oficial, criada_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), projeto_id = VALUES(projeto_id), data_hora = VALUES(data_hora),
         descricao = VALUES(descricao), tipo = IF(tipo_pelo_admin, tipo, VALUES(tipo)), revisar = IF(tipo_pelo_admin, revisar, VALUES(revisar)),
         turno = VALUES(turno), nominal = VALUES(nominal), secreta = VALUES(secreta), aprovada = VALUES(aprovada),
         sim = VALUES(sim), nao = VALUES(nao), abstencao = VALUES(abstencao), obstrucao = VALUES(obstrucao),
         outros = VALUES(outros), ausentes = VALUES(ausentes), quorum = VALUES(quorum), link_oficial = VALUES(link_oficial)`,
      [v.casa, v.idOficial, projetoId, v.dataHora, v.descricao, tipo, revisar, turno(v.descricao), v.nominal, v.secreta,
        v.aprovada, p.sim, p.nao, p.abstencao, p.obstrucao, p.outros, p.ausentes, quorum(ref.sigla, v.casa), v.linkOficial]));
    const nova = !antes;
    const votacaoId = antes?.id ?? r.insertId;

    // Votos e orientações só nos tipos que os guardam (o tipo efetivo: o do admin, se houver).
    const [[efetivo]] = /** @type {any} */ (await db.query('SELECT tipo FROM votacoes WHERE id = ?', [votacaoId]));
    const guardar = guardaVotos(efetivo.tipo);
    await db.query('DELETE FROM votos WHERE votacao_id = ?', [votacaoId]);
    await db.query('DELETE FROM orientacoes WHERE votacao_id = ?', [votacaoId]);
    for (let i = 0; guardar && i < votos.length; i += 300) {
      const lote = votos.slice(i, i + 300);
      await db.query('INSERT INTO votos (votacao_id, casa, parlamentar_id, nome, partido, uf, voto_oficial, voto) VALUES ?',
        [lote.map((x) => [votacaoId, v.casa, x.parlamentarId, x.nome, x.partido, x.uf, x.votoOficial, x.voto])]);
    }
    if (guardar && v.orientacoes.length) {
      const unicas = [...new Map(v.orientacoes.map((o) => [o.bancada, o])).values()];
      await db.query('INSERT INTO orientacoes (votacao_id, bancada, orientacao, partidos) VALUES ?',
        [unicas.map((o) => [votacaoId, o.bancada, o.orientacao, JSON.stringify(o.partidos)])]);
    }

    // Resultado pendente: votação principal com resultado, de projeto acompanhado; uma vez só.
    const [[vt]] = /** @type {any} */ (await db.query(
      `SELECT v.tipo, v.aprovada, v.turno, p.acompanhar, p.apelido, p.sigla, p.numero, p.ano
         FROM votacoes v JOIN projetos p ON p.id = v.projeto_id WHERE v.id = ?`, [votacaoId]));
    let resultado = false;
    if (vt.tipo === 'principal' && vt.acompanhar && vt.aprovada != null) {
      const titulo = tituloResultado({ casa: v.casa, aprovada: Boolean(vt.aprovada), sigla: vt.sigla, numero: vt.numero,
        ano: vt.ano, apelido: vt.apelido, turno: vt.turno });
      const [ri] = /** @type {any} */ (await db.query('INSERT IGNORE INTO resultados (votacao_id, titulo) VALUES (?, ?)', [votacaoId, titulo]));
      resultado = ri.affectedRows === 1;
    }
    await db.commit();
    return { nova, votos: guardar ? votos.length : 0, revisar, resultado, ref };
  } catch (e) {
    await db.rollback().catch(() => {});
    throw e;
  }
}

/**
 * Busca de novo uma votação na Casa e grava (votos conforme o tipo efetivo). Usada quando o admin muda o tipo
 * para um que guarda votos. Senado: as votações do dia, achada pelo id.
 * @param {Conexao} db @param {number} votacaoId @param {(t: string) => void} [log]
 */
export async function recoletarVotacao(db, votacaoId, log = () => {}) {
  await db.query(`SET time_zone = '-03:00'`);
  const [[v]] = /** @type {any} */ (await db.query(
    `SELECT v.casa, v.id_oficial, DATE_FORMAT(v.data_hora, '%Y-%m-%d') AS dia, p.sigla, p.numero, p.ano
       FROM votacoes v LEFT JOIN projetos p ON p.id = v.projeto_id WHERE v.id = ?`, [votacaoId]));
  if (!v) return null;
  const lida = v.casa === 'camara'
    ? await camara.detalharCamara(v.id_oficial)
    : (await senado.votacoesSenado({ de: v.dia, ate: v.dia })).find((x) => x.idOficial === v.id_oficial);
  if (!lida) throw new Error(`Votação ${v.casa}:${v.id_oficial} não encontrada na Casa.`);
  // Sozinha, a votação perde a apensação do dia (seguirApensacao): fica no projeto em que já estava.
  const guardado = v.sigla ? { sigla: v.sigla, numero: Number(v.numero), ano: Number(v.ano) } : null;
  const ajustada = guardado && !projetoCitado(lida.descricao) && !(lida.projeto && mesmo(lida.projeto, guardado))
    ? { ...lida, projeto: { ...guardado, idCasa: null }, apensada: true }
    : lida;
  return gravarVotacao(db, ajustada, log);
}

// ---------- Rotinas ----------

/**
 * Última etapa das rotinas de votações e de pauta: temas sugeridos pela IA para os projetos novos. Falha aqui
 * só vira linha no histórico; a coleta continua valendo.
 * @param {Conexao} db @param {(t: string) => void} log @param {string} origem tag do trace no Langfuse
 */
async function etapaClassificacao(db, log, origem) {
  try {
    const r = await classificarProjetos(db, { log, tags: [origem] });
    if (r.feitos || r.erros) log(`Classificação: ${r.feitos} projeto(s), ${r.temasNovos} tema(s) novo(s) sugerido(s), ${r.erros} erro(s)`);
  } catch (e) {
    log(`Erro na classificação dos projetos: ${/** @type {Error} */ (e).message}`);
  }
}

const chaveRef = (/** @type {any} */ r) => `${r.sigla}-${r.numero}-${r.ano}`;

/**
 * Apensação na Câmara: quando uma votação do dia registrada sob o projeto X cita na descrição o projeto Y,
 * as outras votações do mesmo dia sob X que não citam projeto nenhum ("Aprovado o Requerimento.",
 * "Aprovada a Preferência.") também são de Y. Elas vão para Y, marcadas para revisão.
 * @param {import('./votacoes.mjs').VotacaoColetada[]} lidas
 */
export function seguirApensacao(lidas) {
  const desvios = new Map();
  for (const v of lidas) {
    const citado = projetoCitado(v.descricao);
    if (v.projeto && citado && TIPOS_PROJETO.includes(citado.sigla) && !mesmo(citado, v.projeto)) {
      desvios.set(`${chaveRef(v.projeto)}|${v.dataHora.slice(0, 10)}`, citado);
    }
  }
  return lidas.map((v) => {
    const destino = v.projeto && !projetoCitado(v.descricao) && desvios.get(`${chaveRef(v.projeto)}|${v.dataHora.slice(0, 10)}`);
    return destino ? { ...v, projeto: { ...destino, idCasa: null }, apensada: true } : v;
  });
}

/**
 * Coleta as votações do período nas Casas pedidas. Uma Casa com erro não para a outra; uma votação com
 * erro não para as demais.
 * @param {Conexao} db
 * @param {{ origem: Origem, de: string, ate: string, casas?: ('camara' | 'senado')[], log?: (t: string) => void,
 *   fontes?: { camara: typeof camara, senado: typeof senado }, classificar?: boolean }} opcoes
 */
export function coletarVotacoes(db, { origem, de, ate, casas = ['camara', 'senado'], log, fontes = FONTES, classificar = true }) {
  return comTrava(db, { origem, rotina: 'votacoes', de, ate, log }, async ({ log, conta }) => {
    const gravar = async (/** @type {import('./votacoes.mjs').VotacaoColetada} */ v) => {
      try {
        const g = await gravarVotacao(db, v, log);
        if (!g) return;
        conta.votos += g.votos;
        if (g.nova) {
          conta.novas++;
          log(`${v.casa === 'camara' ? 'Câmara' : 'Senado'} ${v.idOficial}: ${g.ref.sigla} ${g.ref.numero}/${g.ref.ano}, ${g.votos} votos`
            + `${g.revisar ? ' (projeto da descrição difere do registrado)' : ''}${g.resultado ? ', resultado na fila' : ''}`);
        }
      } catch (e) {
        conta.erros++;
        log(`Erro na votação ${v.casa}:${v.idOficial}: ${/** @type {Error} */ (e).message}`);
      }
    };
    if (casas.includes('camara')) {
      try {
        const ids = await fontes.camara.listarCamara({ de, ate });
        log(`Câmara: ${ids.length} votações no Plenário`);
        /** @type {import('./votacoes.mjs').VotacaoColetada[]} */
        const lidas = [];
        for (const id of ids) {
          try {
            lidas.push(await fontes.camara.detalharCamara(id));
          } catch (e) {
            conta.erros++;
            log(`Erro na votação camara:${id}: ${/** @type {Error} */ (e).message}`);
          }
        }
        for (const v of seguirApensacao(lidas)) await gravar(v);
      } catch (e) {
        conta.erros++;
        log(`Erro na Câmara: ${/** @type {Error} */ (e).message}`);
      }
    }
    if (casas.includes('senado')) {
      try {
        const lista = await fontes.senado.votacoesSenado({ de, ate });
        log(`Senado: ${lista.length} votações de projeto`);
        for (const v of lista) await gravar(v);
      } catch (e) {
        conta.erros++;
        log(`Erro no Senado: ${/** @type {Error} */ (e).message}`);
      }
    }
    if (classificar) await etapaClassificacao(db, log, origem);
  });
}

/**
 * Marca "na pauta hoje" os projetos da pauta do Plenário das duas Casas (cria os que faltam).
 * @param {Conexao} db @param {{ origem: Origem, dia?: string, log?: (t: string) => void }} opcoes
 */
export function atualizarPauta(db, { origem, dia = hojeBrasilia(), log }) {
  return comTrava(db, { origem, rotina: 'pauta', de: dia, ate: dia, log }, async ({ log, conta }) => {
    for (const [casa, buscarPauta] of /** @type {const} */ ([['camara', camara.pautaCamara], ['senado', senado.pautaSenado]])) {
      try {
        const refs = await buscarPauta(dia);
        log(`${casa === 'camara' ? 'Câmara' : 'Senado'}: ${refs.length} projetos na pauta`);
        for (const ref of refs) {
          const idCasa = 'idCasa' in ref ? /** @type {any} */ (ref).idCasa : null;
          const id = await garantirProjeto(db, ref, casa === 'camara' ? { idCamara: idCasa } : {}, log);
          const [r] = /** @type {any} */ (await db.query(
            'UPDATE projetos SET na_pauta_em = ? WHERE id = ? AND (na_pauta_em IS NULL OR na_pauta_em <> ?)', [dia, id, dia]));
          if (r.affectedRows) conta.novas++;
        }
      } catch (e) {
        conta.erros++;
        log(`Erro na pauta (${casa}): ${/** @type {Error} */ (e).message}`);
      }
    }
    await etapaClassificacao(db, log, origem);
  });
}

// Situações que encerram a tramitação: o projeto deixa de ser consultado todo dia.
const ENCERRADA = /transformad[oa] em (norma|lei)|promulgad|arquivad|vetad[oa] totalmente|prejudicad|retirad[oa] pelo autor/i;

/**
 * Lê a situação de um projeto nas duas Casas e grava. `situacao_mudou_em` (UTC) marca a mudança para o painel.
 * Devolve o texto da mudança, ou null se nada mudou.
 * @param {Conexao} db @param {any} p linha de projetos (id, sigla, numero, ano, id_camara, situacao_camara, situacao_senado)
 */
export async function atualizarSituacaoDoProjeto(db, p) {
  const [c, s] = await Promise.all([
    camara.proposicaoCamara({ sigla: p.sigla, numero: p.numero, ano: p.ano, idCasa: p.id_camara }).catch(() => null),
    senado.processoSenado(p).catch(() => null),
  ]);
  const novaC = c?.situacao ?? p.situacao_camara;
  const novaS = s?.situacao ?? p.situacao_senado;
  const mudou = novaC !== p.situacao_camara || novaS !== p.situacao_senado;
  await db.query(
    `UPDATE projetos SET situacao_camara = ?, situacao_senado = ?, situacao_em = NOW(),
       situacao_mudou_em = IF(?, UTC_TIMESTAMP(), situacao_mudou_em),
       id_camara = COALESCE(id_camara, ?), id_senado = COALESCE(id_senado, ?) WHERE id = ?`,
    [novaC, novaS, mudou, c?.idCamara ?? null, s?.idSenado ?? null, p.id]);
  return mudou ? [novaC && `Câmara: ${novaC}`, novaS && `Senado: ${novaS}`].filter(Boolean).join(' · ') : null;
}

/**
 * Atualiza a situação em cada Casa dos projetos acompanhados que não terminaram a tramitação.
 * @param {Conexao} db @param {{ origem: Origem, log?: (t: string) => void }} opcoes
 */
export function atualizarSituacoes(db, { origem, log }) {
  return comTrava(db, { origem, rotina: 'situacao', log }, async ({ log, conta }) => {
    const [projetos] = /** @type {any} */ (await db.query(
      'SELECT id, sigla, numero, ano, id_camara, situacao_camara, situacao_senado FROM projetos WHERE acompanhar'));
    for (const p of projetos) {
      if (ENCERRADA.test(p.situacao_camara ?? '') || ENCERRADA.test(p.situacao_senado ?? '')) continue;
      const nome = `${p.sigla} ${p.numero}/${p.ano}`;
      try {
        const mudanca = await atualizarSituacaoDoProjeto(db, p);
        if (mudanca) {
          conta.novas++;
          log(`${nome}: ${mudanca}`);
        }
      } catch (e) {
        conta.erros++;
        log(`Erro na situação de ${nome}: ${/** @type {Error} */ (e).message}`);
      }
    }
  });
}

/** Há sessão deliberativa em andamento agora em alguma das Casas? (falha de uma conta como "não") */
export async function sessaoEmAndamento(dia = hojeBrasilia()) {
  const [c, s] = await Promise.all([
    camara.sessaoEmAndamentoCamara(dia).catch(() => false),
    senado.sessaoEmAndamentoSenado(dia).catch(() => false),
  ]);
  return c || s;
}
