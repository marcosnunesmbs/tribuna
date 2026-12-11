import { exigirAdmin } from '@/lib/admin';
import { carregarParametros, contarParaReset } from '@/lib/dados';
import { ResetGeral } from './ResetGeral';
import { TAMANHO_TEXTO, TAMANHO_TEXTO_LONGO, type Parametro } from '@/lib/parametros.mjs';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { salvarConfiguracoes } from '../acoes';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Configurações' };

// Um campo por item da tabela `parametros`, conforme o tipo.
function Campo({ p, invalido }: { p: Parametro; invalido: boolean }) {
  const nome = `p:${p.chave}`;
  const id = `campo-${p.chave}`;
  const ajuda = `ajuda-${p.chave}`;
  const erro = invalido ? ' input-error' : '';
  const comum = { id, name: nome, 'aria-describedby': ajuda, 'aria-invalid': invalido || undefined };

  let controle: React.ReactNode;
  if (p.tipo === 'booleano') {
    controle = <input type="checkbox" {...comum} defaultChecked={p.valor === 'true'} className="toggle toggle-primary" />;
  } else if (p.tipo === 'texto_longo') {
    controle = (
      <textarea {...comum} defaultValue={p.valor} maxLength={TAMANHO_TEXTO_LONGO} rows={4}
        className={`textarea w-full${invalido ? ' textarea-error' : ''}`} />
    );
  } else if (p.tipo === 'numero') {
    controle = (
      <div className="join">
        <input {...comum} type="number" step={1} required defaultValue={p.valor}
          min={p.minimo ?? undefined} max={p.maximo ?? undefined} className={`input join-item w-28${erro}`} />
        {p.unidade && <span className="join-item btn btn-disabled pointer-events-none">{p.unidade}</span>}
      </div>
    );
  } else {
    controle = <input {...comum} type="text" defaultValue={p.valor} maxLength={TAMANHO_TEXTO} className={`input w-full${erro}`} />;
  }

  const limites = p.tipo === 'numero' && (p.minimo != null || p.maximo != null)
    ? ` De ${p.minimo ?? '—'} a ${p.maximo ?? '—'}.` : '';
  return (
    <div className="flex flex-col gap-1.5 border-b border-base-300 pb-4 last:border-0 last:pb-0">
      <label htmlFor={id} className="font-semibold">{p.nome}</label>
      {controle}
      <p id={ajuda} className={`text-sm ${invalido ? 'text-error' : 'text-base-content/70'}`}>
        {invalido && 'Valor inválido. '}
        {p.descricao}{limites} Padrão: {p.tipo === 'booleano' ? (p.padrao === 'true' ? 'ligado' : 'desligado') : p.padrao}.
      </p>
    </div>
  );
}

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await exigirAdmin();
  const { erro } = await searchParams;
  const [parametros, contagem] = await Promise.all([carregarParametros(), contarParaReset()]);

  return (
    <div className="flex flex-col gap-6">
    <section className="card border border-base-300 bg-base-100">
      <div className="card-body gap-4">
        <h1 className="card-title font-serif">Configurações</h1>
        {parametros.length === 0 ? (
          <div role="status" className="alert alert-warning alert-soft">
            Nenhuma configuração cadastrada. Rode <code>npm run banco</code> para criar os itens.
          </div>
        ) : (
          <form action={salvarConfiguracoes} className="flex flex-col gap-4">
            {parametros.map((p) => <Campo key={p.chave} p={p} invalido={erro === p.chave} />)}
            <div>
              <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
            </div>
          </form>
        )}
      </div>
    </section>
    <section className="card border border-error/40 bg-base-100">
      <div className="card-body gap-3">
        <h2 className="card-title text-error">Reset geral</h2>
        <p className="text-sm text-base-content/70">
          Apaga falas coletadas, citações (fila e publicadas), publicações, histórico do robô, uso da IA e
          estatísticas. Mantém parlamentares, temas e configurações. Pede confirmação antes.
        </p>
        <div><ResetGeral contagem={contagem} /></div>
      </div>
    </section>
    </div>
  );
}
