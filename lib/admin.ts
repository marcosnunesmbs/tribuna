// Login do painel: senha única na variável de ambiente ADMIN_SENHA.
// O cookie guarda um HMAC da senha; trocar a senha derruba todas as sessões.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const COOKIE = 'tribuna_admin';
const DURACAO = 60 * 60 * 24 * 7; // 7 dias

// Marca o navegador do admin para as estatísticas não contarem as visitas dele ao site público.
// Não identifica ninguém (valor fixo) e só existe em quem entrou no painel.
export const NAO_CONTAR = 'tribuna_nao_contar';

export const senhaConfigurada = () => Boolean(process.env.ADMIN_SENHA);

const assinar = (texto: string) =>
  createHmac('sha256', process.env.ADMIN_SENHA!).update(`tribuna-admin:${texto}`).digest();

const iguais = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export function senhaCorreta(senha: string) {
  if (!senhaConfigurada()) return false;
  // Compara os HMACs, que têm tamanho fixo, para não vazar o tamanho da senha.
  return iguais(assinar(senha), assinar(process.env.ADMIN_SENHA!));
}

export async function abrirSessao() {
  const expira = Date.now() + DURACAO * 1000;
  const valor = `${expira}.${assinar(String(expira)).toString('hex')}`;
  (await cookies()).set(COOKIE, valor, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/admin',
    maxAge: DURACAO,
  });
  await marcarNaoContar();
}

// Também chamada pelo painel a cada sessão do navegador (app/admin/nao-contar/route.ts): quem já
// estava logado antes desta marca existir, ou perdeu o cookie, volta a ficar fora das estatísticas.
export async function marcarNaoContar() {
  (await cookies()).set(NAO_CONTAR, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function fecharSessao() {
  const c = await cookies();
  c.delete({ name: COOKIE, path: '/admin' });
  c.delete({ name: NAO_CONTAR, path: '/' });
}

export async function logado() {
  if (!senhaConfigurada()) return false;
  const valor = (await cookies()).get(COOKIE)?.value ?? '';
  const [expira, assinatura] = valor.split('.');
  if (!expira || !assinatura || Number(expira) < Date.now()) return false;
  return iguais(Buffer.from(assinatura, 'hex'), assinar(expira));
}

// Chamar no topo de toda página e de toda ação do painel.
export async function exigirAdmin() {
  if (!(await logado())) redirect('/admin/login');
}
