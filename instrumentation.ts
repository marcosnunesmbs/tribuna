// Roda uma vez quando o servidor do Next sobe: liga o rastreio no Langfuse (se configurado no
// .env.local, scripts/rastreio.mjs) e o agendador do robô (lib/robo.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { iniciarRastreio } = await import('./scripts/rastreio.mjs');
  if (iniciarRastreio()) console.log('[robô] rastreio no Langfuse ligado');
  const { iniciarAgendador } = await import('./lib/robo');
  iniciarAgendador();
}
