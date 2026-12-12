// Seleção: para cada fala ainda não analisada, o motor escolhe o trecho e os temas.
// Só vira citação (pendente, para o admin revisar) o que existe palavra por palavra na transcrição.
// Trecho da IA que não bate é descartado (uma nova tentativa, avisando a IA; depois, desiste).
import { propagateAttributes, startActiveObservation } from '@langfuse/tracing';
import { context, ROOT_CONTEXT } from '@opentelemetry/api';
import { condicaoElegiveis } from './avulsa.mjs';
import { conferirResposta, escolherTrecho, idCitacao, montarPrompt } from './extrair.mjs';
import { formatarUsd } from './custo.mjs';
import { modeloEfetivo, perguntar, rotuloMotor } from './ia.mjs';
import { mencionaProjeto, slugProjeto } from './votacoes.mjs';
import { entradaDaFala, resumoDaAnalise, usoParaLangfuse } from './rastreio-formato.mjs';
import { carregarPrecos, gravarUso } from './uso-ia.mjs';

export async function carregarTemasAtivos(db) {
  const [linhas] = await db.query(
    'SELECT id, slug, nome, tipo, descricao, ementa, palavras_chave FROM temas WHERE ativo ORDER BY nome',
  );
  return linhas.map((t) => ({
    ...t,
    ativo: true,
    palavrasChave: typeof t.palavras_chave === 'string' ? JSON.parse(t.palavras_chave) : (t.palavras_chave ?? []),
  }));
}

export const MAX_PROJETOS_PROMPT = 30;

/**
 * Projetos acompanhados, para o prompt da seleção (até MAX_PROJETOS_PROMPT: primeiro os da pauta e os votados
 * há menos tempo) e para o vínculo por texto (todos). `slug` = identificador no prompt ("pec-26-2026").
 */
export async function carregarProjetosAcompanhados(db) {
  const [linhas] = await db.query(
    `SELECT p.id, p.sigla, p.numero, p.ano, p.apelido, p.resumo, p.ementa
       FROM projetos p WHERE p.acompanhar
      ORDER BY p.na_pauta_em IS NULL, p.na_pauta_em DESC,
               (SELECT MAX(v.data_hora) FROM votacoes v WHERE v.projeto_id = p.id) DESC, p.id DESC`);
  return linhas.map((p) => ({ ...p, numero: Number(p.numero), ano: Number(p.ano), slug: slugProjeto(p) }));
}

/** Projetos que o trecho ou o parágrafo citam pelo número ou pelo apelido (sem IA). */
export const projetosPorTexto = (r, projetos) =>
  projetos.filter((p) => mencionaProjeto(`${r.trecho}
${r.contexto ?? ''}`, p)).map((p) => p.slug);

// Pergunta ao motor e confere. Devolve o resultado de conferirResposta.
// Exportada para o botão "Testar" do painel.
// `aoUsar(uso)` é chamado depois de cada pergunta à IA (inclusive a segunda tentativa), com o uso
// devolvido pelo motor ou null: a primeira chamada já foi paga mesmo que a segunda falhe. Pode
// devolver o custo gravado (US$), que vai junto para o Langfuse (o mesmo número do painel).
// `pergunta` só muda nos testes (motor falso).
//
// Langfuse (scripts/rastreio.mjs): um trace por fala analisada com IA, "analisar-fala", com as
// perguntas ("escolher-trecho", generation) e a conferência literal ("conferir-literal", guardrail).
// `rastreio`: sessão (uma execução do robô), tags e metadados do trace. Sem Langfuse ligado, nada é enviado.
/**
 * @param {any} fala
 * @param {any[]} temas
 * @param {{ motor: string, modelo?: string, aoUsar?: (uso: any) => unknown, pergunta?: Function, projetos?: any[],
 *   rastreio?: { sessionId?: string, tags?: string[], metadata?: Record<string, string> } }} opcoes
 */
export async function analisar(fala, temas, { motor, modelo, aoUsar = () => {}, pergunta = perguntar, rastreio = {}, projetos = [] }) {
  const slugs = temas.map((t) => t.slug);
  const slugsProjetos = projetos.map((p) => p.slug);
  if (motor === 'palavras-chave') {
    const e = escolherTrecho(fala.transcricao, temas);
    return e ? { tipo: 'citacao', ...e, projetos: [], motivo: '' } : { tipo: 'nada', motivo: 'Nenhuma frase com palavra-chave de tema ativo.' };
  }
  const prompt = montarPrompt(fala, temas, projetos);
  const nomeModelo = modeloEfetivo(motor, modelo);

  // Uma pergunta à IA = uma generation, com modelo, uso e custo.
  const pedir = (texto, tentativa) => startActiveObservation('escolher-trecho', async (g) => {
    g.update({
      model: nomeModelo || motor,
      input: [{ role: 'user', content: texto }],
      modelParameters: { temperature: 0.2 },
      metadata: { motor, tentativa },
    });
    try {
      const { resposta, uso } = await pergunta(motor, modelo, texto);
      const custo = await aoUsar(uso);
      g.update({
        output: resposta,
        usageDetails: usoParaLangfuse(uso),
        ...(typeof custo === 'number' ? { costDetails: { total: custo } } : {}),
        ...(uso?.idExterno ? { metadata: { motor, tentativa, idExterno: uso.idExterno } } : {}),
      });
      return resposta;
    } catch (e) {
      g.update({ level: 'ERROR', statusMessage: e.message });
      throw e;
    }
  }, { asType: 'generation' });

  // A regra do produto: o trecho tem de existir palavra por palavra na transcrição.
  const conferir = (resposta) => startActiveObservation('conferir-literal', (o) => {
    o.update({ input: { relevante: resposta?.relevante, trecho: resposta?.trecho, temas: resposta?.temas } });
    const r = conferirResposta(resposta, fala.transcricao, slugs, slugsProjetos);
    o.update({
      output: resumoDaAnalise(r),
      ...(r.tipo === 'rejeitada' ? { level: 'WARNING', statusMessage: 'Trecho não aparece literalmente na fala.' } : {}),
    });
    return r;
  }, { asType: 'guardrail' });

  // Contexto raiz: o trace não fica pendurado em spans do Next (pedido do painel) que não vão para o Langfuse.
  return context.with(ROOT_CONTEXT, () => propagateAttributes({
    traceName: 'analisar-fala',
    sessionId: rastreio.sessionId,
    tags: [motor, ...(rastreio.tags ?? [])],
    metadata: { motor, modelo: nomeModelo, casa: fala.casa, ...(rastreio.metadata ?? {}) },
  }, () => startActiveObservation('analisar-fala', async (raiz) => {
    raiz.update({ input: entradaDaFala(fala) });
    try {
      let r = await conferir(await pedir(prompt, 1));
      if (r.tipo === 'rejeitada') {
        const aviso = `\n\nATENÇÃO: sua resposta anterior não aparece literalmente na fala:\n«${r.trechoIa}»\n` +
          'Copie o trecho exatamente como está escrito entre <<<FALA e FALA>>>, sem mudar nenhum caractere.';
        r = await conferir(await pedir(prompt + aviso, 2));
      }
      raiz.update({ output: resumoDaAnalise(r), ...(r.tipo === 'rejeitada' ? { level: 'WARNING' } : {}) });
      return r;
    } catch (e) {
      raiz.update({ level: 'ERROR', statusMessage: e.message });
      throw e;
    }
  }, { asType: 'chain' })));
}

export const PARALELO_MAX = 5;

/** Temas do pedido à IA: os ativos, ou só os ativos que estão no filtro da execução avulsa. */
export function temasDoPrompt(ativos, filtros) {
  if (!filtros?.temas?.length) return ativos;
  const pedidos = new Set(filtros.temas.map((t) => t.slug));
  return ativos.filter((t) => pedidos.has(t.slug));
}

// Langfuse aceita metadados só como texto.
function metadadosFiltros(filtros) {
  return {
    filtroParlamentares: filtros.parlamentares.map((p) => p.nome).join(', '),
    filtroTemas: filtros.temas.map((t) => t.slug).join(', '),
    periodo: `${filtros.de} a ${filtros.ate}`,
  };
}

// Devolve { analisadas, novas, rejeitadas, erros }.
// `paralelo`: quantas falas são analisadas ao mesmo tempo. Cada trabalhador pega a próxima fala de
// uma fila única (não é um por parlamentar: um pode ter 20 falas e outro 1). Só a espera pela IA
// roda em paralelo; as gravações no banco passam uma de cada vez (a conexão é uma só).
// `filtros` (execução avulsa, scripts/avulsa.mjs): falas elegíveis por condicaoElegiveis e, com
// filtro de tema, só esses temas no prompt e na conferência. Sem filtros, o comportamento normal.
export async function selecionar(db, {
  motor, modelo, limite = 40, paralelo = 1, log = console.log, deveParar = () => false, aoAvancar = () => {},
  execucaoId = null, origem = 'terminal', filtros = null,
} = {}) {
  // Langfuse: cada fala é um trace; a execução inteira é a sessão que os agrupa.
  const rastreio = {
    sessionId: execucaoId != null ? `execucao-${execucaoId}` : undefined,
    tags: [origem],
    metadata: {
      origem,
      ...(execucaoId != null ? { execucaoId: String(execucaoId) } : {}),
      ...(filtros ? metadadosFiltros(filtros) : {}),
    },
  };
  const rotulo = rotuloMotor(motor, modelo);
  // Atualiza os contadores antes de cada registro: o painel lê os dois juntos.
  const placarLog = (texto) => {
    aoAvancar(placar);
    log(texto);
  };
  const temas = temasDoPrompt(await carregarTemasAtivos(db), filtros);
  const idTema = new Map(temas.map((t) => [t.slug, t.id]));
  // Projetos acompanhados: todos no vínculo por texto; no prompt, até MAX_PROJETOS_PROMPT e só sem filtro de tema
  // (a execução avulsa por tema pergunta só daqueles temas).
  const acompanhados = await carregarProjetosAcompanhados(db);
  const idProjeto = new Map(acompanhados.map((p) => [p.slug, p.id]));
  const projetosPrompt = filtros?.temas.length ? [] : acompanhados.slice(0, MAX_PROJETOS_PROMPT);
  const placar = { analisadas: 0, novas: 0, rejeitadas: 0, erros: 0 };
  if (!temas.length) {
    log(filtros?.temas.length ? 'Nenhum dos temas do filtro está ativo: nada a selecionar.' : 'Nenhum tema ativo: nada a selecionar.');
    return placar;
  }
  if (filtros?.temas.length) log(`Temas do pedido à IA: ${temas.map((t) => t.nome).join(', ')}.`);
  if (projetosPrompt.length && motor !== 'palavras-chave') log(`Projetos acompanhados no pedido à IA: ${projetosPrompt.length}.`);

  const onde = filtros
    ? condicaoElegiveis(filtros)
    : { sql: "f.analisada_em IS NULL AND f.transcricao IS NOT NULL AND f.transcricao <> ''", params: [] };
  const [falas] = await db.query(
    `SELECT f.id, f.codigo_oficial, f.transcricao, f.tipo, DATE_FORMAT(f.data, '%d/%m/%Y') AS data,
            p.nome AS parlamentar, p.partido, p.uf, p.casa
       FROM falas f JOIN parlamentares p ON p.id = f.parlamentar_id
      WHERE ${onde.sql}
      ORDER BY f.data DESC
      LIMIT ?`,
    [...onde.params, Math.max(1, Math.min(500, Number(limite) || 40))],
  );
  const [[{ resto }]] = await db.query(`SELECT COUNT(*) AS resto FROM falas f WHERE ${onde.sql}`, onde.params);
  // Palavras-chave não espera nada: paralelo não ajuda.
  const trabalhadores = motor === 'palavras-chave'
    ? 1
    : Math.min(falas.length, Math.max(1, Math.min(PARALELO_MAX, Math.trunc(Number(paralelo)) || 1)));
  log(`Seleção com ${rotulo}: ${falas.length} falas nesta rodada (${resto} ${filtros ? 'elegíveis' : 'sem análise'} no total)` +
    (trabalhadores > 1 ? `, ${trabalhadores} em paralelo.` : '.'));

  // Preços buscados uma vez por execução (catálogo e preço manual), só para motor com IA.
  const precos = motor === 'palavras-chave' || !falas.length ? {} : await carregarPrecos(db, motor, modelo, log);
  const gasto = { chamadas: 0, custo: 0, semPreco: 0 };

  const marcar = (falaId, nota) =>
    db.execute('UPDATE falas SET analisada_em = NOW(), analise_motor = ?, analise_nota = ? WHERE id = ?',
      [rotulo, nota ? String(nota).slice(0, 500) : null, falaId]);

  // Grava o resultado de uma fala. Roda uma de cada vez (ver emSerie).
  async function registrar(fala, r) {
    placar.analisadas++;
    const id = idCitacao(fala.codigo_oficial);
    const [[anterior]] = await db.execute('SELECT status FROM citacoes WHERE id = ?', [id]);
    // Já decidida no painel: não mexe.
    if (anterior && anterior.status !== 'pendente') {
      await marcar(fala.id, 'Citação já decidida no painel.');
      return;
    }
    if (r.tipo !== 'citacao') {
      if (r.tipo === 'rejeitada') {
        placar.rejeitadas++;
        placarLog(`Descartado (${fala.parlamentar} ${fala.data}): ${r.motivo}`);
      }
      // A transcrição mudou e a citação pendente antiga não vale mais.
      if (anterior) await db.execute(`DELETE FROM citacoes WHERE id = ? AND status = 'pendente'`, [id]);
      await marcar(fala.id, r.motivo);
      return;
    }
    await db.beginTransaction();
    try {
      await db.execute(
        `INSERT INTO citacoes (id, fala_id, trecho, contexto, motor, motivo) VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE trecho = VALUES(trecho), contexto = VALUES(contexto),
           motor = VALUES(motor), motivo = VALUES(motivo)`,
        [id, fala.id, r.trecho, r.contexto, rotulo, r.motivo || null],
      );
      await db.execute('DELETE FROM citacao_temas WHERE citacao_id = ?', [id]);
      for (const slug of r.temas) {
        await db.execute('INSERT INTO citacao_temas (citacao_id, tema_id) VALUES (?, ?)', [id, idTema.get(slug)]);
      }
      // Projetos: os da IA e os citados pelo número ou apelido (o da IA vale como origem quando os dois batem).
      await db.execute('DELETE FROM citacao_projetos WHERE citacao_id = ?', [id]);
      const porTexto = projetosPorTexto(r, acompanhados);
      for (const slug of new Set([...(r.projetos ?? []), ...porTexto])) {
        if (!idProjeto.has(slug)) continue;
        await db.execute('INSERT INTO citacao_projetos (citacao_id, projeto_id, origem) VALUES (?, ?, ?)',
          [id, idProjeto.get(slug), r.projetos?.includes(slug) ? 'ia' : 'texto']);
      }
      r.projetosLigados = [...new Set([...(r.projetos ?? []), ...porTexto])].filter((s) => idProjeto.has(s));
      await marcar(fala.id, null);
      await db.commit();
    } catch (e) {
      await db.rollback();
      throw e;
    }
    if (!anterior) placar.novas++;
    placarLog(`Citação ${anterior ? 'atualizada' : 'nova'}: ${fala.parlamentar} ${fala.data} [${[...r.temas, ...(r.projetosLigados ?? [])].join(', ')}]`);
  }

  // Uma conexão só: a transação de um trabalhador não pode se misturar com a de outro.
  let filaGravacao = Promise.resolve();
  const emSerie = (fn) => {
    const p = filaGravacao.then(fn);
    filaGravacao = p.catch(() => {});
    return p;
  };

  let proxima = 0;
  let parar = false;
  let errosSeguidos = 0;
  const interromper = (motivo) => {
    if (parar) return;
    parar = true;
    placarLog(motivo);
  };

  async function trabalhador() {
    while (!parar && proxima < falas.length) {
      const fala = falas[proxima++];
      aoAvancar(placar);
      if (deveParar()) {
        interromper('Parada pedida: seleção interrompida.');
        return;
      }
      let r;
      try {
        // Cada chamada à IA grava o uso na fila de gravações; falha ali é só aviso.
        // Devolve o custo gravado, que vai também para o Langfuse.
        const aoUsar = (uso) =>
          emSerie(() => gravarUso(db, { execucaoId, falaId: fala.id, motor, modelo, uso, precos }))
            .then((g) => {
              if (!g) return null;
              gasto.chamadas++;
              if (g.custo == null) gasto.semPreco++;
              else gasto.custo += g.custo;
              return g.custo;
            })
            .catch((e) => {
              log(`AVISO: uso da IA não gravado (${fala.parlamentar} ${fala.data}): ${e.message}`);
              return null;
            });
        r = await analisar(fala, temas, {
          motor, modelo, aoUsar, projetos: projetosPrompt,
          rastreio: { ...rastreio, metadata: { ...rastreio.metadata, falaId: String(fala.id) } },
        });
        errosSeguidos = 0;
      } catch (e) {
        // Falha do motor (rede, cota, CLI): a fala continua sem análise e entra na próxima rodada.
        placar.erros++;
        placarLog(`ERRO em ${fala.parlamentar} ${fala.data}: ${e.message}`);
        if (++errosSeguidos >= 3) interromper('Três erros seguidos: seleção interrompida. Confira o motor em /admin/robo.');
        continue;
      }
      try {
        await emSerie(() => registrar(fala, r));
      } catch (e) {
        parar = true; // erro de banco: os outros terminam a fala atual e param
        throw e;
      }
    }
  }

  // allSettled: se um trabalhador falhar, espera os outros terminarem antes de devolver o erro
  // (senão eles gravariam depois da execução encerrada e da trava solta).
  const fim = await Promise.allSettled(Array.from({ length: trabalhadores }, trabalhador));
  const falha = fim.find((f) => f.status === 'rejected');
  if (falha) throw falha.reason;
  aoAvancar(placar);
  log(`Seleção: ${placar.analisadas} analisadas, ${placar.novas} citações novas, ${placar.rejeitadas} descartadas por não serem literais, ${placar.erros} erros.`);
  if (gasto.chamadas) {
    log(gasto.semPreco === gasto.chamadas
      ? `Custo da IA: ${gasto.chamadas} chamadas, todas sem preço.`
      : `Custo da IA: ${formatarUsd(gasto.custo)} em ${gasto.chamadas} chamadas` +
        (gasto.semPreco ? ` (${gasto.semPreco} sem preço).` : '.'));
  }
  return placar;
}
