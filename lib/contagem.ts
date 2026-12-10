// Gravação das estatísticas no servidor, com o freio em memória (1 por minuto por chave).
// O IP entra só na chave do freio, que some em até 1 minuto; nunca é gravado.
import { type Evento, type PaginaContada, alvosPublicados, registrarEvento } from '@/lib/dados';
import { criarFreio, diaEmBrasilia } from '@/lib/estatisticas.mjs';

const freio = criarFreio(60_000);

export const ipDe = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || 'local';

// Conta um evento se o alvo existe e está publicado e se a chave não passou pelo freio. true = gravado.
export async function contar(e: { evento: Evento; pagina: PaginaContada; alvo: string; canal: string }, ip: string) {
  if (!(await alvosPublicados())[e.pagina].has(e.alvo)) return false;
  if (!freio.permitir(`${ip}|${e.evento}|${e.pagina}|${e.alvo}|${e.canal}`)) return false;
  await registrarEvento({ dia: diaEmBrasilia(), ...e });
  return true;
}
