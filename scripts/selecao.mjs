// Seleção: para cada fala ainda não analisada, o motor escolhe o trecho e os temas.
// Só vira citação (pendente, para o admin revisar) o que existe palavra por palavra na transcrição.
// Trecho da IA que não bate é descartado (uma nova tentativa, avisando a IA; depois, desiste).
import { conferirResposta, escolherTrecho, idCitacao, montarPrompt } from './extrair.mjs';
import { formatarUsd } from './custo.mjs';
import { perguntar, rotuloMotor } from './ia.mjs';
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

// Pergunta ao motor e confere. Devolve o resultado de conferirResposta.
// Exportada para o botão "Testar" do painel.
// `aoUsar(uso)` é chamado depois de cada pergunta à IA (inclusive a segunda tentativa), com o uso
// devolvido pelo motor ou null: a primeira chamada já foi paga mesmo que a segunda falhe.
// `pergunta` só muda nos testes (motor falso).
/**
 * @param {any} fala
 * @param {any[]} temas
 * @param {{ motor: string, modelo?: string, aoUsar?: (uso: any) => unknown, pergunta?: Function }} opcoes
 */
export async function analisar(fala, temas, { motor, modelo, aoUsar = () => {}, pergunta = perguntar }) {
  const slugs = temas.map((t) => t.slug);
  if (motor === 'palavras-chave') {
    const e = escolherTrecho(fala.transcricao, temas);
    return e ? { tipo: 'citacao', ...e, motivo: '' } : { tipo: 'nada', motivo: 'Nenhuma frase com palavra-chave de tema ativo.' };
  }
  const prompt = montarPrompt(fala, temas);
  const pedir = async (texto) => {
    const { resposta, uso } = await pergunta(motor, modelo, texto);
    await aoUsar(uso);
    return resposta;
  };
  const primeira = conferirResposta(await pedir(prompt), fala.transcricao, slugs);
  if (primeira.tipo !== 'rejeitada') return primeira;
  const aviso = `\n\nATENÇÃO: sua resposta anterior não aparece literalmente na fala:\n«${primeira.trechoIa}»\n` +
    'Copie o trecho exatamente como está escrito entre <<<FALA e FALA>>>, sem mudar nenhum caractere.';
  return conferirResposta(await pedir(prompt + aviso), fala.transcricao, slugs);
}

export const PARALELO_MAX = 5;

// Devolve { analisadas, novas, rejeitadas, erros }.
// `paralelo`: quantas falas são analisadas ao mesmo tempo. Cada trabalhador pega a próxima fala de
// uma fila única (não é um por parlamentar: um pode ter 20 falas e outro 1). Só a espera pela IA
// roda em paralelo; as gravações no banco passam uma de cada vez (a conexão é uma só).
export async function selecionar(db, {
  motor, modelo, limite = 40, paralelo = 1, log = console.log, deveParar = () => false, aoAvancar = () => {},
  execucaoId = null,
} = {}) {
  const rotulo = rotuloMotor(motor, modelo);
  // Atualiza os contadores antes de cada registro: o painel lê os dois juntos.
  const placarLog = (texto) => {
    aoAvancar(placar);
    log(texto);
  };
  const temas = await carregarTemasAtivos(db);
  const idTema = new Map(temas.map((t) => [t.slug, t.id]));
  const placar = { analisadas: 0, novas: 0, rejeitadas: 0, erros: 0 };
  if (!temas.length) {
    log('Nenhum tema ativo: nada a selecionar.');
    return placar;
  }

  const [falas] = await db.query(
    `SELECT f.id, f.codigo_oficial, f.transcricao, f.tipo, DATE_FORMAT(f.data, '%d/%m/%Y') AS data,
            p.nome AS parlamentar, p.partido, p.uf, p.casa
       FROM falas f JOIN parlamentares p ON p.id = f.parlamentar_id
      WHERE f.analisada_em IS NULL AND f.transcricao IS NOT NULL AND f.transcricao <> ''
      ORDER BY f.data DESC
      LIMIT ?`,
    [Math.max(1, Math.min(500, Number(limite) || 40))],
  );
  const [[{ resto }]] = await db.query('SELECT COUNT(*) AS resto FROM falas WHERE analisada_em IS NULL');
  // Palavras-chave não espera nada: paralelo não ajuda.
  const trabalhadores = motor === 'palavras-chave'
    ? 1
    : Math.min(falas.length, Math.max(1, Math.min(PARALELO_MAX, Math.trunc(Number(paralelo)) || 1)));
  log(`Seleção com ${rotulo}: ${falas.length} falas nesta rodada (${resto} sem análise no total)` +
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
      await marcar(fala.id, null);
      await db.commit();
    } catch (e) {
      await db.rollback();
      throw e;
    }
    if (!anterior) placar.novas++;
    placarLog(`Citação ${anterior ? 'atualizada' : 'nova'}: ${fala.parlamentar} ${fala.data} [${r.temas.join(', ')}]`);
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
        const aoUsar = (uso) =>
          emSerie(() => gravarUso(db, { execucaoId, falaId: fala.id, motor, modelo, uso, precos }))
            .then((g) => {
              if (!g) return;
              gasto.chamadas++;
              if (g.custo == null) gasto.semPreco++;
              else gasto.custo += g.custo;
            })
            .catch((e) => log(`AVISO: uso da IA não gravado (${fala.parlamentar} ${fala.data}): ${e.message}`));
        r = await analisar(fala, temas, { motor, modelo, aoUsar });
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
