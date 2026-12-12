// Uma execução = coleta + seleção, registrada em `execucoes`. Uma por vez: trava GET_LOCK no
// MySQL (vale entre processos: painel, agendador e terminal). Usada pelo terminal (importar.mjs)
// e pelo site (lib/robo.ts). A conexão é dedicada: a trava vive enquanto ela estiver aberta.
import { condicaoElegiveis, diasDoPeriodo, estimarCusto, resumoFiltros } from './avulsa.mjs';
import { coletar } from './coleta.mjs';
import { montarPrompt } from './extrair.mjs';
import { MOTORES, rotuloMotor } from './ia.mjs';
import { MAX_PROJETOS_PROMPT, carregarProjetosAcompanhados, carregarTemasAtivos, selecionar, temasDoPrompt } from './selecao.mjs';
import { carregarPrecos } from './uso-ia.mjs';

const TRAVA = 'tribuna_execucao';

export const CONFIG_PADRAO = {
  motor: 'palavras-chave',
  modelos: Object.fromEntries(Object.entries(MOTORES).map(([id, m]) => [id, m.modeloPadrao])),
  agendamento: { ativo: false, intervaloHoras: 6 },
  dias: 3, // janela da coleta, em dias
  limite: 40, // falas analisadas por execução (custo da IA)
  paralelo: 1, // falas analisadas ao mesmo tempo (até PARALELO_MAX)
};

// Configuração gravada pelo painel, completada com o padrão.
export async function lerConfig(db) {
  const [[linha]] = await db.query(`SELECT valor FROM configuracoes WHERE chave = 'robo'`);
  const salvo = linha ? (typeof linha.valor === 'string' ? JSON.parse(linha.valor) : linha.valor) : {};
  return {
    ...CONFIG_PADRAO,
    ...salvo,
    modelos: { ...CONFIG_PADRAO.modelos, ...(salvo.modelos ?? {}) },
    agendamento: { ...CONFIG_PADRAO.agendamento, ...(salvo.agendamento ?? {}) },
  };
}

// Horários das execuções em Brasília, como o resto do banco.
export const prepararConexao = (db) => db.query(`SET time_zone = '-03:00'`);

// Tenta pegar a trava. Devolve null se já houver execução rodando; senão, um objeto com rodar().
// Quem chama decide se espera (terminal) ou deixa rodando em segundo plano (painel).
// `filtros` (só com origem 'avulsa', já validados por validarFiltros): coleta só dos parlamentares
// do filtro no período (pulada sem parlamentar) e seleção pelas regras da execução avulsa.
/**
 * @param {any} db
 * @param {{ origem: string, dias?: number, motor: string, modelo?: string, limite: number, paralelo?: number,
 *   filtros?: import('./avulsa.mjs').Filtros | null, semColeta?: boolean, eco?: (texto: string) => void }} opcoes
 */
// `semColeta`: só a seleção das falas que já aguardam análise (botão "Analisar agora"); grava dias = 0.
export async function abrirExecucao(db, { origem, dias, motor, modelo, limite, paralelo = 1, filtros = null, semColeta = false, eco = () => {} }) {
  if (filtros) dias = diasDoPeriodo(filtros.de, filtros.ate);
  else if (semColeta) dias = 0;
  await prepararConexao(db);
  // Se o processo morrer sem fechar a conexão, o MySQL só a derruba (e solta a trava) depois de
  // wait_timeout, que por padrão é 8 h. 15 min cobre a maior espera dentro de uma execução
  // (chamada de IA com novas tentativas, ~7 min) e não trava o robô por horas.
  await db.query('SET SESSION wait_timeout = 900');
  const [[{ ok }]] = await db.query('SELECT GET_LOCK(?, 0) AS ok', [TRAVA]);
  if (ok !== 1) return null;

  // Temos a trava: qualquer "rodando" que sobrou é de processo que morreu no meio.
  await db.query(`UPDATE execucoes SET status = 'interrompida', fim = NOW() WHERE status = 'rodando'`);
  const rotulo = rotuloMotor(motor, modelo);
  const [ins] = await db.execute(
    `INSERT INTO execucoes (origem, motor, dias, filtros, inicio) VALUES (?, ?, ?, ?, NOW())`,
    [origem, rotulo, dias, filtros ? JSON.stringify(filtros) : null],
  );
  const id = ins.insertId;

  const linhas = [];
  const placar = { falas_lidas: 0, falas_novas: 0, analisadas: 0, citacoes_novas: 0, rejeitadas: 0, erros: 0 };
  let gravadoEm = 0;
  const gravar = () =>
    db.execute(
      `UPDATE execucoes SET falas_lidas = ?, falas_novas = ?, analisadas = ?, citacoes_novas = ?,
         rejeitadas = ?, erros = ?, log = ? WHERE id = ?`,
      [placar.falas_lidas, placar.falas_novas, placar.analisadas, placar.citacoes_novas,
        placar.rejeitadas, placar.erros, linhas.join('\n'), id],
    );
  // Registro com hora; vai para o banco a cada 3 s, para o painel acompanhar.
  const log = (texto) => {
    const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', timeStyle: 'medium' }).format(new Date());
    linhas.push(`[${hora}] ${texto}`);
    eco(texto);
    if (/^ERRO/.test(texto)) placar.erros++;
    if (Date.now() - gravadoEm > 3000) {
      gravadoEm = Date.now();
      gravar().catch(() => {});
    }
  };

  async function rodar() {
    let status = 'ok';
    try {
      // Os contadores sobem durante a execução (o painel acompanha), não só no fim.
      const aoColetar = (c) => { placar.falas_lidas = c.lidas; placar.falas_novas = c.novas; };
      if (!filtros && semColeta) {
        log(`Execução ${origem}: só análise das falas que aguardam, com ${rotulo} (até ${limite} falas).`);
      } else if (!filtros) {
        log(`Execução ${origem}: coleta dos últimos ${dias} dias, seleção com ${rotulo} (até ${limite} falas).`);
        await coletar(db, { dias, log, aoAvancar: aoColetar });
      } else {
        log(`Execução avulsa (${resumoFiltros(filtros)}): seleção com ${rotulo} (até ${limite} falas).`);
        if (filtros.parlamentares.length) {
          await coletar(db, {
            parlamentarIds: filtros.parlamentares.map((p) => p.id), de: filtros.de, ate: filtros.ate,
            log, aoAvancar: aoColetar,
          });
        } else {
          log('Coleta pulada: o filtro não tem parlamentar (só analisa falas que já estão no banco).');
        }
      }
      await selecionar(db, {
        motor, modelo, limite, paralelo, log, execucaoId: id, origem, filtros,
        aoAvancar: (s) => {
          placar.analisadas = s.analisadas;
          placar.citacoes_novas = s.novas;
          placar.rejeitadas = s.rejeitadas;
        },
      });
      log('Fim.');
    } catch (e) {
      status = 'erro';
      log(`ERRO fatal: ${e.message}`);
    } finally {
      await gravar().catch(() => {});
      await db.execute(`UPDATE execucoes SET status = ?, fim = NOW() WHERE id = ?`, [status, id]).catch(() => {});
      await db.query('SELECT RELEASE_LOCK(?)', [TRAVA]).catch(() => {});
    }
    return { id, status, ...placar };
  }

  return { id, rodar };
}

// Parlamentares e temas ativos, no formato que validarFiltros (avulsa.mjs) espera.
export async function cadastroParaFiltros(db) {
  const [parlamentaresAtivos] = await db.query(
    'SELECT id, nome, casa, id_oficial, partido, uf FROM parlamentares WHERE ativo ORDER BY nome',
  );
  const [temasAtivos] = await db.query('SELECT id, slug, nome FROM temas WHERE ativo ORDER BY nome');
  return { parlamentaresAtivos, temasAtivos };
}

// Prévia da execução avulsa: falas elegíveis já no banco e custo estimado da IA. Só leitura (não
// pega a trava). As falas que a coleta ainda vai trazer não entram na conta.
// Devolve { total, analisadas, custo (US$, 0 sem IA, null sem preço), temas (nomes no pedido) }.
export async function previaAvulsa(db, { filtros, motor, modelo, limite }) {
  await prepararConexao(db);
  const onde = condicaoElegiveis(filtros);
  const lim = Math.max(1, Math.min(500, Number(limite) || 40));
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM falas f WHERE ${onde.sql}`, onde.params);
  const [[r]] = await db.query(
    `SELECT COUNT(*) AS n, COALESCE(SUM(LEAST(CHAR_LENGTH(x.transcricao), 60000)), 0) AS caracteres
       FROM (SELECT f.transcricao FROM falas f WHERE ${onde.sql} ORDER BY f.data DESC LIMIT ?) x`,
    [...onde.params, lim],
  );
  const temas = temasDoPrompt(await carregarTemasAtivos(db), filtros);
  const projetos = filtros?.temas.length ? [] : (await carregarProjetosAcompanhados(db)).slice(0, MAX_PROJETOS_PROMPT);
  // Parte fixa do prompt (instruções + temas + projetos + cabeçalho), igual em toda fala.
  const caracteresFixos = montarPrompt(
    { transcricao: '', parlamentar: 'Nome do Parlamentar', partido: 'PART', uf: 'UF', casa: 'camara', data: '00/00/0000', tipo: 'discurso' },
    temas, projetos,
  ).length;
  const analisadas = Number(r.n);
  const precos = motor === 'palavras-chave' || !analisadas ? {} : await carregarPrecos(db, motor, modelo);
  const custo = estimarCusto({ motor, falas: analisadas, caracteres: Number(r.caracteres), caracteresFixos, precos });
  return { total: Number(total), analisadas, custo, temas: temas.map((t) => t.nome) };
}

// Minutos desde o início da última execução (qualquer origem); null se nunca rodou.
export async function minutosDesdeUltima(db) {
  await prepararConexao(db);
  const [[r]] = await db.query('SELECT TIMESTAMPDIFF(MINUTE, MAX(inicio), NOW()) AS m FROM execucoes');
  return r.m == null ? null : Number(r.m);
}
