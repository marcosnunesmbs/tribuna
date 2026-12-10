// Roda uma vez quando o servidor do Next sobe: liga o agendador do robô (lib/robo.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { iniciarAgendador } = await import('./lib/robo');
  iniciarAgendador();
}
