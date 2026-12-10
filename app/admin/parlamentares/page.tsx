import { exigirAdmin } from '@/lib/admin';
import { type Parlamentar, carregarParlamentares, nomeCasa } from '@/lib/dados';
import { Avatar } from '../../componentes/Avatar';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { adicionarParlamentar, trocarParlamentar } from '../acoes';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Promise<{ busca?: string }> };

type Encontrado = { casa: Parlamentar['casa']; id: number; nome: string; partido: string; uf: string };
type Resultado = { casa: Parlamentar['casa']; lista: Encontrado[]; erro?: string };

const pegar = async (url: string) => {
  const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15_000), cache: 'no-store' });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

// Deputados em exercício (legislatura atual), pela API da Câmara.
async function buscarNaCamara(nome: string): Promise<Resultado> {
  try {
    const r = await pegar(`https://dadosabertos.camara.leg.br/api/v2/deputados?nome=${encodeURIComponent(nome)}&ordem=ASC&ordenarPor=nome&itens=50`);
    const lista = (r.dados as { id: number; nome: string; siglaPartido: string; siglaUf: string }[])
      .map((d) => ({ casa: 'camara' as const, id: d.id, nome: d.nome, partido: d.siglaPartido, uf: d.siglaUf }));
    return { casa: 'camara', lista };
  } catch {
    return { casa: 'camara', lista: [], erro: 'Não foi possível consultar a API da Câmara agora.' };
  }
}

// Senadores em exercício. A API não busca por nome: traz os 81 e filtra aqui (sem acento).
async function buscarNoSenado(nome: string): Promise<Resultado> {
  try {
    const r = await pegar('https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json');
    type Ident = { CodigoParlamentar: string; NomeParlamentar: string; NomeCompletoParlamentar: string; SiglaPartidoParlamentar: string; UfParlamentar: string };
    const todos = (r.ListaParlamentarEmExercicio.Parlamentares.Parlamentar as { IdentificacaoParlamentar: Ident }[])
      .map((x) => x.IdentificacaoParlamentar);
    const termo = normalizar(nome);
    const lista = todos
      .filter((s) => normalizar(`${s.NomeParlamentar} ${s.NomeCompletoParlamentar}`).includes(termo))
      .map((s) => ({ casa: 'senado' as const, id: Number(s.CodigoParlamentar), nome: s.NomeParlamentar, partido: s.SiglaPartidoParlamentar, uf: s.UfParlamentar }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { casa: 'senado', lista };
  } catch {
    return { casa: 'senado', lista: [], erro: 'Não foi possível consultar a API do Senado agora.' };
  }
}

export default async function Parlamentares({ searchParams }: Props) {
  await exigirAdmin();
  const busca = (await searchParams).busca?.trim() ?? '';
  const lista = await carregarParlamentares();
  const resultados = busca.length >= 3 ? await Promise.all([buscarNaCamara(busca), buscarNoSenado(busca)]) : null;
  const aqui = busca ? `/admin/parlamentares?busca=${encodeURIComponent(busca)}` : '/admin/parlamentares';
  const acompanhado = (e: Encontrado) => lista.find((p) => p.casa === e.casa && p.id === e.id);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-serif text-3xl font-bold">Parlamentares</h1>
        <p className="text-sm text-base-content/70">
          Só os ativos entram na próxima importação. Desativar não apaga as citações já publicadas.
        </p>
      </div>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body gap-3">
          <h2 className="card-title text-base">Buscar deputado ou senador em exercício</h2>
          <form action="/admin/parlamentares" className="join w-full">
            <input type="search" name="busca" defaultValue={busca} minLength={3} placeholder="Nome (mín. 3 letras)"
              aria-label="Nome do parlamentar" className="input join-item w-full" />
            <button type="submit" className="btn btn-primary join-item">Buscar</button>
          </form>

          {resultados?.map(({ casa, lista: achados, erro }) => (
            <div key={casa} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <span className={`badge badge-sm ${casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(casa)}</span>
                {achados.length} {achados.length === 1 ? 'resultado' : 'resultados'}
              </h3>
              {erro && <div role="alert" className="alert alert-error alert-soft">{erro}</div>}
              {!erro && achados.length === 0 && (
                <p className="text-sm text-base-content/70">
                  Nenhum {casa === 'camara' ? 'deputado' : 'senador'} em exercício com esse nome.
                </p>
              )}
              {achados.length > 0 && (
                <ul className="list rounded-box border border-base-300">
                  {achados.map((d) => {
                    const atual = acompanhado(d);
                    return (
                      <li key={d.id} className="list-row items-center">
                        <Avatar casa={d.casa} id={d.id} nome={d.nome} tamanho={36} />
                        <div className="list-col-grow">
                          <div className="font-medium">{d.nome}</div>
                          <div className="text-xs text-base-content/70">{d.partido}-{d.uf}</div>
                        </div>
                        {atual?.ativo ? <span className="badge badge-success badge-soft">acompanhado</span> : (
                          <form action={adicionarParlamentar}>
                            <input type="hidden" name="casa" value={d.casa} />
                            <input type="hidden" name="id" value={d.id} />
                            <input type="hidden" name="nome" value={d.nome} />
                            <input type="hidden" name="partido" value={d.partido} />
                            <input type="hidden" name="uf" value={d.uf} />
                            <input type="hidden" name="voltar" value={aqui} />
                            <BotaoEnviar className="btn btn-sm btn-outline">{atual ? 'Reativar' : 'Acompanhar'}</BotaoEnviar>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      <h2 className="font-serif text-xl font-bold">Acompanhados</h2>
      <div className="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table className="table">
          <thead><tr><th>Nome</th><th>Partido</th><th className="hidden sm:table-cell">Casa</th><th></th></tr></thead>
          <tbody>
            {lista.map((p) => (
              <tr key={`${p.casa}-${p.id}`} className={p.ativo ? '' : 'opacity-60'}>
                <td className="font-medium">
                  <div className="flex items-center gap-3">
                    <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={32} />
                    <span>
                      {p.nome}
                      {!p.ativo && <span className="badge badge-ghost badge-sm ml-2">inativo</span>}
                    </span>
                  </div>
                </td>
                <td>{p.partido}-{p.uf}</td>
                <td className="hidden sm:table-cell">{nomeCasa(p.casa)}</td>
                <td>
                  <form action={trocarParlamentar} className="flex justify-end">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="casa" value={p.casa} />
                    <input type="hidden" name="voltar" value={aqui} />
                    <BotaoEnviar className={`btn btn-xs ${p.ativo ? 'btn-ghost text-error' : 'btn-outline'}`}>
                      {p.ativo ? 'Desativar' : 'Reativar'}
                    </BotaoEnviar>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
