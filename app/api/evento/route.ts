// Recebe eventos anônimos do navegador (abertura de página, clique em compartilhar) e soma 1 ao
// total do dia. Não grava IP, user-agent nem cookie. Responde sempre 204: quem tenta abusar não
// recebe sinal do que foi aceito.
import { cookies, headers } from 'next/headers';
import type { Evento, PaginaContada } from '@/lib/dados';
import { NAO_CONTAR } from '@/lib/admin';
import { contar, ipDe } from '@/lib/contagem';
import { ehRobo, validarEvento } from '@/lib/estatisticas.mjs';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const h = await headers();
    if (ehRobo(h.get('user-agent') ?? '')) return vazio();
    if ((await cookies()).has(NAO_CONTAR)) return vazio(); // navegador de admin
    const texto = await req.text();
    if (texto.length > 500) return vazio();
    const e = validarEvento(JSON.parse(texto));
    if (e) await contar({ ...e, evento: e.evento as Evento, pagina: e.pagina as PaginaContada }, ipDe(h));
  } catch {
    // Corpo inválido ou banco fora do ar: a página do visitante não depende disto.
  }
  return vazio();
}

const vazio = () => new Response(null, { status: 204 });
