// Uso: npm run votacoes                                   (últimos 3 dias, Câmara e Senado)
//      npm run votacoes -- --de=2026-12-01 --ate=2026-12-10
//      npm run votacoes -- --de=2026-12-10 --ate=2026-12-10 --casa=camara
//      npm run votacoes -- --pauta                        (marca os projetos da pauta de hoje)
//      npm run votacoes -- --situacao                     (atualiza a situação dos projetos acompanhados)
// Coleta as votações do Plenário (até 30 dias por vez), liga cada uma ao projeto e grava votos e
// orientações. Fica registrada em /admin/robo, aba Votações, como coleta "terminal".
import { conectar } from './conexao.mjs'; // primeiro: carrega o .env.local
import { atualizarPauta, atualizarSituacoes, coletarVotacoes } from './coleta-votacoes.mjs';
import { encerrarRastreio, iniciarRastreio } from './rastreio.mjs';

const opcoes = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
    const [chave, ...valor] = a.slice(2).split('=');
    return [chave, valor.join('=')];
  }),
);
const diaBrasilia = (n = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() - n * 86_400_000));
const DIA = /^\d{4}-\d{2}-\d{2}$/;

const de = opcoes.de || diaBrasilia(2);
const ate = opcoes.ate || diaBrasilia(0);
if (!DIA.test(de) || !DIA.test(ate) || de > ate) {
  console.error('Período inválido: use --de=AAAA-MM-DD --ate=AAAA-MM-DD, com de <= ate.');
  process.exit(1);
}
if ((Date.parse(ate) - Date.parse(de)) / 86_400_000 > 30) {
  console.error('Período maior que 30 dias: divida em partes.');
  process.exit(1);
}
const casas = opcoes.casa ? opcoes.casa.split(',') : ['camara', 'senado'];
if (casas.some((c) => c !== 'camara' && c !== 'senado')) {
  console.error('--casa aceita camara, senado ou camara,senado.');
  process.exit(1);
}

// Langfuse (se configurado): a classificação dos projetos no fim da rotina vira trace.
if (!('situacao' in opcoes) && iniciarRastreio()) console.log('Rastreio no Langfuse ligado.');

const db = await conectar();
try {
  const log = (/** @type {string} */ t) => console.log(t);
  const r = 'pauta' in opcoes
    ? await atualizarPauta(db, { origem: 'terminal', log })
    : 'situacao' in opcoes
      ? await atualizarSituacoes(db, { origem: 'terminal', log })
      : await coletarVotacoes(db, { origem: 'terminal', de, ate, casas: /** @type {any} */ (casas), log });
  if (r === 'ocupado') {
    console.error('Outra coleta de votações está rodando. Tente de novo em alguns minutos.');
    process.exitCode = 1;
  } else {
    console.log(`\nColeta ${r.id}: ${r.novas} novas, ${r.votos} votos gravados, ${r.erros} erros.`);
    if (r.status === 'erro') process.exitCode = 1;
  }
} finally {
  await db.end();
  await encerrarRastreio(); // processo curto: manda os traces que faltam antes de sair
}
