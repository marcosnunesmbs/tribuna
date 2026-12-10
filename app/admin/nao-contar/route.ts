// Garante a marca "não contar" no navegador de quem está logado no painel. Fica sob /admin porque o
// cookie da sessão só vai para esse caminho. Responde sempre 204.
import { logado, marcarNaoContar } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (await logado()) await marcarNaoContar();
  return new Response(null, { status: 204 });
}
