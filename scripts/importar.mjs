// Uso: npm run importar                           (últimos 30 dias, motor configurado no painel)
//      npm run importar -- 7                      (últimos 7 dias)
//      npm run importar -- 7 --motor=gemini       (força um motor: palavras-chave, gemini, openrouter, claude, agy)
//      npm run importar -- 7 --modelo=gemini-2.5-pro --limite=10
//      npm run importar -- 7 --motor=claude --paralelo=3   (3 falas analisadas ao mesmo tempo)
// Coleta as falas dos parlamentares ativos e seleciona trechos das que ainda não foram analisadas.
// Fica registrada em /admin/robo como execução "terminal".
//
// Execução avulsa (qualquer filtro abaixo): só esses parlamentares e/ou temas, num período de até 365 dias.
//      npm run importar -- --parlamentar=camara:204534,senado:5672 --de=2026-01-01 --ate=2026-06-30
//      npm run importar -- --tema=saude --de=2026-09-01 --ate=2026-12-10 --previa   (só mostra a prévia)
//   Parlamentar por casa:id_oficial (o número do endereço do perfil); tema pelo slug. Sem --de/--ate,
//   o período é o dos últimos N dias (o número, ou 30). Só coleta quando há parlamentar no filtro.
//   Nunca mexe em fala que já tem citação. Fica registrada como execução "avulsa".
import { conectar } from './conexao.mjs'; // primeiro: carrega o .env.local
import { resumoFiltros, validarFiltros } from './avulsa.mjs';
import { formatarUsd } from './custo.mjs';
import { abrirExecucao, cadastroParaFiltros, lerConfig, previaAvulsa } from './execucao.mjs';
import { MOTORES } from './ia.mjs';
import { encerrarRastreio, iniciarRastreio } from './rastreio.mjs';

const opcoes = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
    const [chave, ...valor] = a.slice(2).split('=');
    return [chave, valor.join('=')];
  }),
);
const dias = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 30);
const avulsa = ['parlamentar', 'tema', 'de', 'ate'].some((k) => k in opcoes);

// 'AAAA-MM-DD' em Brasília, `n` dias atrás.
const diaBrasilia = (n = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() - n * 86_400_000));

// Langfuse (se configurado no .env.local): cada fala analisada com IA vira um trace.
if (!('previa' in opcoes) && iniciarRastreio()) console.log('Rastreio no Langfuse ligado.');

const db = await conectar();
try {
  const config = await lerConfig(db);
  const motor = opcoes.motor || config.motor;
  if (!MOTORES[motor]) throw new Error(`Motor desconhecido: ${motor}. Use: ${Object.keys(MOTORES).join(', ')}`);
  const ajustes = {
    motor,
    modelo: opcoes.modelo || config.modelos[motor],
    limite: Number(opcoes.limite || config.limite),
    paralelo: Number(opcoes.paralelo || config.paralelo),
  };

  let filtros = null;
  if (avulsa) {
    const v = validarFiltros(
      { parlamentares: opcoes.parlamentar, temas: opcoes.tema, de: opcoes.de || diaBrasilia(dias - 1), ate: opcoes.ate || diaBrasilia() },
      await cadastroParaFiltros(db),
    );
    if (!v.ok) throw new Error(v.erro);
    filtros = v.filtros;
    const p = await previaAvulsa(db, { filtros, ...ajustes });
    console.log(`Execução avulsa: ${resumoFiltros(filtros)}`);
    console.log(`Prévia: ${p.total} falas elegíveis no banco; ${p.analisadas} serão analisadas (limite ${ajustes.limite}).`);
    console.log(`Custo estimado: ${p.custo == null ? 'desconhecido (modelo sem preço)' : formatarUsd(p.custo)}.` +
      (filtros.parlamentares.length ? ' Falas novas trazidas pela coleta não entram na conta.' : ''));
    if ('previa' in opcoes) process.exit(0);
  } else if ('previa' in opcoes) {
    throw new Error('--previa só vale para execução avulsa (--parlamentar, --tema, --de, --ate).');
  }

  const exec = await abrirExecucao(db, {
    origem: avulsa ? 'avulsa' : 'terminal', dias, filtros, ...ajustes, eco: (t) => console.log(t),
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
} catch (e) {
  console.error(`ERRO: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.end();
  await encerrarRastreio(); // processo curto: manda os traces que faltam antes de sair
}
