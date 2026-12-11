import Link from 'next/link';
import { exigirAdmin } from '@/lib/admin';
import { type Parlamentar, carregarParlamentares, nomeCasa } from '@/lib/dados';
import { contarPartidos, filtrar, lerFiltros, normalizar, urlFiltros } from '@/lib/filtro-parlamentares.mjs';
import { ESTADOS } from '@/lib/ufs';
import { Avatar } from '../../componentes/Avatar';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { LogoPartido } from '../../componentes/LogoPartido';
import { adicionarParlamentar, trocarParlamentar } from '../acoes';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Promise<{ busca?: string; partido?: string; uf?: string; casa?: string }> };

type Casa = Parlamentar['casa'];
type Encontrado = { casa: Casa; id: number; nome: string; nomeCompleto?: string; partido: string; uf: string };
type Lista = { lista: Encontrado[]; erro?: string };

const pegar = async (url: string) => {
  const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15_000), cache: 'no-store' });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

// Quem está em exercício muda pouco: guarda a lista de cada Casa por 1 hora (só as que deram certo).
const HORA = 60 * 60 * 1000;
const guardado = new Map<Casa, { em: number; lista: Encontrado[] }>();
async function emExercicio(casa: Casa, buscar: () => Promise<Encontrado[]>): Promise<Lista> {
  const g = guardado.get(casa);
  if (g && Date.now() - g.em < HORA) return { lista: g.lista };
  try {
    const lista = await buscar();
    guardado.set(casa, { em: Date.now(), lista });
    return { lista };
  } catch {
    if (g) return { lista: g.lista }; // a API falhou, mas há uma lista anterior
    return { lista: [], erro: `Não foi possível consultar a API ${casa === 'camara' ? 'da Câmara' : 'do Senado'} agora.` };
  }
}

// Os 513 deputados em exercício, de 100 em 100.
const deputados = () => emExercicio('camara', async () => {
  const todos: Encontrado[] = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const r = await pegar(`https://dadosabertos.camara.leg.br/api/v2/deputados?ordem=ASC&ordenarPor=nome&itens=100&pagina=${pagina}`);
    const dados = r.dados as { id: number; nome: string; siglaPartido: string; siglaUf: string }[];
    todos.push(...dados.map((d) => ({ casa: 'camara' as const, id: d.id, nome: d.nome, partido: d.siglaPartido, uf: d.siglaUf })));
    if (dados.length < 100) break;
  }
  return todos;
});

// Os 81 senadores em exercício (a API não filtra: vem tudo).
const senadores = () => emExercicio('senado', async () => {
  const r = await pegar('https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json');
  type Ident = { CodigoParlamentar: string; NomeParlamentar: string; NomeCompletoParlamentar: string; SiglaPartidoParlamentar: string; UfParlamentar: string };
  return (r.ListaParlamentarEmExercicio.Parlamentares.Parlamentar as { IdentificacaoParlamentar: Ident }[])
    .map(({ IdentificacaoParlamentar: s }) => ({
      casa: 'senado' as const, id: Number(s.CodigoParlamentar), nome: s.NomeParlamentar,
      nomeCompleto: s.NomeCompletoParlamentar, partido: s.SiglaPartidoParlamentar ?? '', uf: s.UfParlamentar,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
});

const SeloCasa = ({ casa }: { casa: Casa }) => (
  <span className={`badge badge-xs ${casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(casa)}</span>
);

// Uma linha no estilo dos posts do site: foto, nome, logo do partido + partido-UF, Casa e a ação.
function Linha({ p, inativo, acao }: { p: Encontrado; inativo?: boolean; acao: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-3 border-b border-base-300 px-4 py-3 ${inativo ? 'opacity-60' : ''}`}>
      <Avatar casa={p.casa} id={p.id} nome={p.nome} tamanho={40} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">
          {p.nome}
          {inativo && <span className="badge badge-ghost badge-xs ml-2 align-middle">inativo</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-base-content/70">
          <span className="inline-flex items-center gap-1.5">
            {p.partido && <LogoPartido sigla={p.partido} tamanho={18} />}
            {p.partido || 'sem partido'}-{p.uf}
          </span>
          <SeloCasa casa={p.casa} />
        </div>
      </div>
      {acao}
    </li>
  );
}

export default async function Parlamentares({ searchParams }: Props) {
  await exigirAdmin();
  const f = lerFiltros(await searchParams);
  const [acompanhados, camara, senado] = await Promise.all([carregarParlamentares(), deputados(), senadores()]);
  const aqui = urlFiltros(f);
  const acompanhado = (e: Encontrado) => acompanhados.find((p) => p.casa === e.casa && p.id === e.id);

  // Opções do filtro de partido: todos os que existem nas Casas hoje e entre os acompanhados.
  const partidos = contarPartidos(
    f.casa === 'senado' ? [] : camara.lista,
    f.casa === 'camara' ? [] : senado.lista,
  );
  for (const p of acompanhados) {
    if (p.partido && !partidos.some((x) => normalizar(x.sigla) === normalizar(p.partido))) partidos.push({ sigla: p.partido, total: 0 });
  }
  const partidoEscolhido = partidos.find((x) => normalizar(x.sigla) === normalizar(f.partido))?.sigla ?? f.partido;

  const encontrados = f.ativo ? filtrar([...camara.lista, ...senado.lista], f) as Encontrado[] : [];
  const erros = [camara.erro, senado.erro].filter(Boolean) as string[];
  const meus = (f.ativo ? filtrar(acompanhados, f) : acompanhados) as Parlamentar[];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-serif text-2xl font-bold">Parlamentares</h1>
        <p className="text-sm text-base-content/70">
          Só os ativos entram na próxima importação. Desativar não apaga as citações já publicadas.
        </p>
      </div>

      <form action="/admin/parlamentares" className="flex flex-col gap-2" role="search">
        <label className="input w-full">
          <svg viewBox="0 0 24 24" className="size-4 opacity-60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
          </svg>
          <input type="search" name="busca" defaultValue={f.digitado} placeholder="Nome (mín. 3 letras, opcional)" aria-label="Nome do parlamentar" />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <select name="partido" defaultValue={partidoEscolhido} aria-label="Partido" className="select w-full">
            <option value="">Todos os partidos</option>
            {partidos.map((p) => (
              <option key={p.sigla} value={p.sigla}>{p.sigla}{p.total > 0 ? ` (${p.total})` : ''}</option>
            ))}
          </select>
          <select name="uf" defaultValue={f.uf} aria-label="Estado" className="select w-full">
            <option value="">Todos os estados</option>
            {Object.entries(ESTADOS).map(([uf, e]) => <option key={uf} value={uf}>{uf} · {e.nome}</option>)}
          </select>
          <select name="casa" defaultValue={f.casa} aria-label="Casa" className="select w-full">
            <option value="">Câmara e Senado</option>
            <option value="camara">Câmara</option>
            <option value="senado">Senado</option>
          </select>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary flex-1">Filtrar</button>
            {f.ativo && <Link href="/admin/parlamentares" className="btn btn-ghost">Limpar</Link>}
          </div>
        </div>
        {f.digitado && !f.nome && <p className="text-xs text-warning">Nome com menos de 3 letras não entra na busca.</p>}
      </form>

      {erros.map((e) => <div key={e} role="alert" className="alert alert-error alert-soft">{e}</div>)}

      {f.ativo && (
        <section className="flex flex-col gap-2">
          <h2 className="font-serif text-lg font-bold">
            Em exercício <span className="text-sm font-normal text-base-content/60">
              · {encontrados.length} {encontrados.length === 1 ? 'resultado' : 'resultados'}
            </span>
          </h2>
          {encontrados.length === 0 ? (
            <p className="text-sm text-base-content/70">Ninguém em exercício com esses filtros.</p>
          ) : (
            <ul className="-mx-4 border-t border-base-300">
              {encontrados.map((d) => {
                const atual = acompanhado(d);
                return (
                  <Linha key={`${d.casa}-${d.id}`} p={d} acao={atual?.ativo
                    ? <span className="badge badge-success badge-soft badge-sm shrink-0">acompanhado</span>
                    : (
                      <form action={adicionarParlamentar} className="shrink-0">
                        <input type="hidden" name="casa" value={d.casa} />
                        <input type="hidden" name="id" value={d.id} />
                        <input type="hidden" name="nome" value={d.nome} />
                        <input type="hidden" name="partido" value={d.partido} />
                        <input type="hidden" name="uf" value={d.uf} />
                        <input type="hidden" name="voltar" value={aqui} />
                        <BotaoEnviar className="btn btn-sm btn-outline rounded-full">{atual ? 'Reativar' : 'Acompanhar'}</BotaoEnviar>
                      </form>
                    )} />
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-lg font-bold">
          Acompanhados <span className="text-sm font-normal text-base-content/60">
            · {meus.length}{f.ativo && ` de ${acompanhados.length}`}
          </span>
        </h2>
        {meus.length === 0 ? (
          <p className="text-sm text-base-content/70">
            {f.ativo ? 'Nenhum acompanhado com esses filtros.' : 'Ninguém acompanhado ainda. Use os filtros acima.'}
          </p>
        ) : (
          <ul className="-mx-4 border-t border-base-300">
            {meus.map((p) => (
              <Linha key={`${p.casa}-${p.id}`} p={p} inativo={!p.ativo} acao={(
                <form action={trocarParlamentar} className="shrink-0">
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="casa" value={p.casa} />
                  <input type="hidden" name="voltar" value={aqui} />
                  <BotaoEnviar className={`btn btn-sm rounded-full ${p.ativo ? 'btn-ghost text-error' : 'btn-outline'}`}>
                    {p.ativo ? 'Desativar' : 'Reativar'}
                  </BotaoEnviar>
                </form>
              )} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
