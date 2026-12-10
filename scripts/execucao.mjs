// Uma execução = coleta + seleção, registrada em `execucoes`. Uma por vez: trava GET_LOCK no
// MySQL (vale entre processos: painel, agendador e terminal). Usada pelo terminal (importar.mjs)
// e pelo site (lib/robo.ts). A conexão é dedicada: a trava vive enquanto ela estiver aberta.
import { coletar } from './coleta.mjs';
import { MOTORES, rotuloMotor } from './ia.mjs';
import { selecionar } from './selecao.mjs';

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
export async function abrirExecucao(db, { origem, dias, motor, modelo, limite, paralelo = 1, eco = () => {} }) {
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
    `INSERT INTO execucoes (origem, motor, dias, inicio) VALUES (?, ?, ?, NOW())`, [origem, rotulo, dias],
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
      log(`Execução ${origem}: coleta dos últimos ${dias} dias, seleção com ${rotulo} (até ${limite} falas).`);
      // Os contadores sobem durante a execução (o painel acompanha), não só no fim.
      await coletar(db, {
        dias, log,
        aoAvancar: (c) => { placar.falas_lidas = c.lidas; placar.falas_novas = c.novas; },
      });
      await selecionar(db, {
        motor, modelo, limite, paralelo, log, execucaoId: id,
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

// Minutos desde o início da última execução (qualquer origem); null se nunca rodou.
export async function minutosDesdeUltima(db) {
  await prepararConexao(db);
  const [[r]] = await db.query('SELECT TIMESTAMPDIFF(MINUTE, MAX(inicio), NOW()) AS m FROM execucoes');
  return r.m == null ? null : Number(r.m);
}
