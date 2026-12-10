// Uso: npm run importar                           (últimos 30 dias, motor configurado no painel)
//      npm run importar -- 7                      (últimos 7 dias)
//      npm run importar -- 7 --motor=gemini       (força um motor: palavras-chave, gemini, openrouter, claude, agy)
//      npm run importar -- 7 --modelo=gemini-2.5-pro --limite=10
//      npm run importar -- 7 --motor=claude --paralelo=3   (3 falas analisadas ao mesmo tempo)
// Coleta as falas dos parlamentares ativos e seleciona trechos das que ainda não foram analisadas.
// Fica registrada em /admin/robo como execução "terminal".
import { conectar } from './conexao.mjs';
import { abrirExecucao, lerConfig } from './execucao.mjs';
import { MOTORES } from './ia.mjs';

const opcoes = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')),
);
const dias = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 30);

const db = await conectar();
try {
  const config = await lerConfig(db);
  const motor = opcoes.motor ?? config.motor;
  if (!MOTORES[motor]) throw new Error(`Motor desconhecido: ${motor}. Use: ${Object.keys(MOTORES).join(', ')}`);
  const exec = await abrirExecucao(db, {
    origem: 'terminal',
    dias,
    motor,
    modelo: opcoes.modelo ?? config.modelos[motor],
    limite: Number(opcoes.limite ?? config.limite),
    paralelo: Number(opcoes.paralelo ?? config.paralelo),
    eco: (t) => console.log(t),
  });
  if (!exec) {
    console.log('Já há uma execução rodando (painel, agendador ou outro terminal). Tente depois.');
    process.exitCode = 1;
  } else {
    const r = await exec.rodar();
    const [[{ n }]] = await db.query(`SELECT COUNT(*) AS n FROM citacoes WHERE status = 'pendente'`);
    console.log(`${n} citações aguardando aprovação em /admin.`);
    if (r.status !== 'ok') process.exitCode = 1;
  }
} finally {
  await db.end();
}
