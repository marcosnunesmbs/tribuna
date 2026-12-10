import { redirect } from 'next/navigation';
import { logado, senhaConfigurada } from '@/lib/admin';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { entrar } from '../acoes';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Promise<{ erro?: string }> };

export default async function Login({ searchParams }: Props) {
  if (await logado()) redirect('/admin/estatisticas');
  const { erro } = await searchParams;

  if (!senhaConfigurada()) {
    return (
      <div role="alert" className="alert alert-warning alert-soft">
        <span>
          O painel está desligado. Defina <code>ADMIN_SENHA</code> em <code>.env.local</code> e reinicie o servidor.
        </span>
      </div>
    );
  }

  return (
    <form action={entrar} className="card mx-auto mt-10 w-full max-w-sm border border-base-300 bg-base-100">
      <div className="card-body gap-4">
        <h1 className="card-title font-serif text-2xl">Entrar no painel</h1>
        {erro && <div role="alert" className="alert alert-error alert-soft py-2">Senha incorreta.</div>}
        <label className="fieldset py-0">
          <span className="fieldset-legend">Senha</span>
          <input type="password" name="senha" required autoFocus autoComplete="current-password" className="input w-full" />
        </label>
        <BotaoEnviar className="btn btn-primary">Entrar</BotaoEnviar>
      </div>
    </form>
  );
}
