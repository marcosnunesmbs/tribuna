import Link from 'next/link';
import { exigirAdmin } from '@/lib/admin';
import { type Painel, painelEstatisticas } from '@/lib/dados';
import { NOME_CANAL, ORIGENS, diaEmBrasilia, variacao } from '@/lib/estatisticas.mjs';
import { urlParlamentar, urlPartido, urlProjeto, urlTema, urlUf, urlVotacao } from '@/lib/site';
import { nomeDoEstado } from '@/lib/ufs';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Estatísticas' };

const PERIODOS = [7, 30, 90];
const REDES = ['wa', 'tg', 'x', 'bs', 'fb', 'nt', 'cp', 'imagem'] as const;
const numero = (n: number) => n.toLocaleString('pt-BR');
const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

function Cartao({ titulo, atual, anterior, nota }: { titulo: string; atual: number; anterior: number; nota: string }) {
  const v = variacao(atual, anterior);
  return (
    <div className="card border border-base-300 bg-base-100">
      <div className="card-body gap-1 p-5">
        <h2 className="text-sm text-base-content/70">{titulo}</h2>
        <p className="font-serif text-4xl font-bold tabular-nums">{numero(atual)}</p>
        <p className="text-sm text-base-content/70">
          {v == null ? 'sem dados no período anterior' : (
            <>
              <span className={`font-semibold ${v > 0 ? 'text-success' : v < 0 ? 'text-error' : ''}`}>
                {v > 0 ? '▲ +' : v < 0 ? '▼ ' : ''}{v}%
              </span>{' '}
              sobre o período anterior ({numero(anterior)})
            </>
          )}
        </p>
        <p className="text-xs text-base-content/50">{nota}</p>
      </div>
    </div>
  );
}

// Barras por dia, uma série só (a cor do tema; o título do gráfico diz o que é). Passar o mouse mostra o valor.
function Barras({ titulo, serie, campo }: { titulo: string; serie: Painel['serie']; campo: 'abertura' | 'compartilhamento' }) {
  const pico = Math.max(0, ...serie.map((s) => s[campo]));
  const maximo = Math.max(1, pico);
  const passo = Math.ceil(serie.length / 8); // rótulos de data espaçados
  return (
    <figure className="flex flex-col items-stretch justify-start gap-2">
      <figcaption className="text-sm font-semibold">{titulo} <span className="font-normal text-base-content/60">({pico ? `máx. ${numero(pico)} num dia` : 'nenhum no período'})</span></figcaption>
      <div className="flex h-36 items-end gap-0.5 border-b border-base-300" role="img" aria-label={`${titulo} por dia`}>
        {serie.map((s) => (
          <div key={s.dia} className="group relative flex h-full flex-1 items-end" title={`${diaCurto(s.dia)}: ${numero(s[campo])}`}>
            <div className="w-full rounded-t bg-primary/80 group-hover:bg-primary" style={{ height: `${(s[campo] / maximo) * 100}%`, minHeight: s[campo] ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="flex gap-0.5 text-[10px] text-base-content/60 tabular-nums">
        {serie.map((s, i) => <span key={s.dia} className="flex-1 overflow-visible whitespace-nowrap">{i % passo === 0 ? diaCurto(s.dia) : ''}</span>)}
      </div>
    </figure>
  );
}

function Lista({ titulo, vazio, itens }: { titulo: string; vazio: string; itens: { chave: string; rotulo: React.ReactNode; total: number }[] }) {
  return (
    <section className="card min-w-0 border border-base-300 bg-base-100">
      <div className="card-body gap-2 p-5">
        <h2 className="card-title font-serif text-lg">{titulo}</h2>
        {itens.length === 0 ? <p className="text-sm text-base-content/60">{vazio}</p> : (
          <ol className="flex flex-col divide-y divide-base-200 text-sm">
            {itens.map((i) => (
              <li key={i.chave} className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="min-w-0 truncate">{i.rotulo}</span>
                <span className="shrink-0 font-semibold tabular-nums">{numero(i.total)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export default async function Estatisticas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await exigirAdmin();
  const pedido = Number((await searchParams).dias);
  const dias = PERIODOS.includes(pedido) ? pedido : 30;
  const p = await painelEstatisticas(dias, diaEmBrasilia());
  const semDados = p.totais.abertura.atual + p.totais.compartilhamento.atual + p.totais.previa.atual === 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold">Estatísticas</h1>
        <div className="join" role="group" aria-label="Período">
          {PERIODOS.map((n) => (
            <Link key={n} href={`/admin/estatisticas?dias=${n}`} className={`btn join-item btn-sm ${n === dias ? 'btn-primary' : ''}`}
              aria-current={n === dias ? 'page' : undefined}>
              {n} dias
            </Link>
          ))}
        </div>
      </div>

      {semDados && (
        <div role="status" className="alert alert-info alert-soft">
          Ainda não há dados nos últimos {dias} dias. As contagens começam quando alguém abre ou compartilha uma
          citação no site público (suas visitas com o painel aberto não contam).
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Cartao titulo="Aberturas" {...p.totais.abertura} nota="Páginas de citação, parlamentar, tema, partido, estado, projeto e votação. Conta aberturas, não pessoas." />
        <Cartao titulo="Cliques em compartilhar" {...p.totais.compartilhamento} nota="Todas as opções do botão, inclusive copiar link e baixar imagem." />
        <Cartao titulo="Prévias nas redes" {...p.totais.previa} nota="Robôs das redes buscando o card. Tendência, não total: as redes guardam a prévia." />
      </div>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body gap-6 p-5">
          <h2 className="card-title font-serif text-lg">Por dia</h2>
          <Barras titulo="Aberturas" serie={p.serie} campo="abertura" />
          <Barras titulo="Cliques em compartilhar" serie={p.serie} campo="compartilhamento" />
          <details className="text-sm">
            <summary className="cursor-pointer text-base-content/70">Ver em tabela</summary>
            <div className="mt-2 max-h-72 overflow-auto">
              <table className="table table-xs">
                <thead><tr><th>Dia</th><th className="text-right">Aberturas</th><th className="text-right">Cliques</th><th className="text-right">Prévias</th></tr></thead>
                <tbody>
                  {[...p.serie].reverse().map((s) => (
                    <tr key={s.dia}><td>{diaCurto(s.dia)}</td><td className="text-right tabular-nums">{s.abertura}</td>
                      <td className="text-right tabular-nums">{s.compartilhamento}</td><td className="text-right tabular-nums">{s.previa}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>

      <div className="grid gap-4">
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body gap-2 p-5">
            <h2 className="card-title font-serif text-lg">Por rede</h2>
            <p className="text-xs text-base-content/60">Cliques no botão × aberturas que chegaram por links com a marca daquela rede × prévias geradas pelos robôs dela.</p>
            <div className="overflow-x-auto"><table className="table table-sm">
              <thead><tr><th>Rede</th><th className="text-right">Cliques</th><th className="text-right">Aberturas</th><th className="text-right">Prévias</th></tr></thead>
              <tbody>
                {REDES.map((r) => (
                  <tr key={r}>
                    <td>{NOME_CANAL[r]}</td>
                    <td className="text-right tabular-nums">{numero(p.canais.compartilhamento[r] ?? 0)}</td>
                    <td className="text-right tabular-nums">{r === 'imagem' ? '—' : numero(p.canais.abertura[r] ?? 0)}</td>
                    <td className="text-right tabular-nums">{['wa', 'tg', 'x', 'bs', 'fb'].includes(r) ? numero(p.canais.previa[r] ?? 0) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        </section>
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body gap-2 p-5">
            <h2 className="card-title font-serif text-lg">Origem das aberturas</h2>
            <p className="text-xs text-base-content/60">Marca do link compartilhado ou, sem ela, o tipo de site de onde a pessoa veio.</p>
            <table className="table table-sm">
              <tbody>
                {ORIGENS.map((o) => (
                  <tr key={o}><td>{NOME_CANAL[o]}</td><td className="text-right tabular-nums">{numero(p.canais.abertura[o] ?? 0)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid gap-4">
        <Lista titulo="Citações mais abertas" vazio="Nenhuma abertura no período." itens={p.citacoes.map((c) => ({
          chave: c.id, total: c.total,
          rotulo: c.trecho
            ? <Link href={`/citacao/${c.id}`} className="link link-hover" title={c.trecho}><b>{c.parlamentar}</b>: “{c.trecho}”</Link>
            : <span className="italic text-base-content/60">citação excluída</span>,
        }))} />
        <Lista titulo="Parlamentares mais abertos" vazio="Nenhuma abertura no período." itens={p.parlamentares.map((x) => {
          const [casa, id] = x.chave.split(':') as ['camara' | 'senado', string];
          return {
            chave: x.chave, total: x.total,
            rotulo: x.nome
              ? <Link href={urlParlamentar(casa, id, x.nome)} className="link link-hover">{x.nome} <span className="text-base-content/60">({x.partido}-{x.uf})</span></Link>
              : <span className="italic text-base-content/60">parlamentar removido</span>,
          };
        })} />
        <Lista titulo="Temas mais abertos" vazio="Nenhuma abertura no período." itens={p.temas.map((t) => ({
          chave: t.slug, total: t.total,
          rotulo: t.nome ? <Link href={urlTema(t.slug)} className="link link-hover">{t.nome}</Link> : <span className="italic text-base-content/60">tema removido</span>,
        }))} />
      </div>
      <div className="grid gap-4">
        <Lista titulo="Partidos mais abertos" vazio="Nenhuma abertura no período." itens={p.partidos.map((x) => ({
          chave: x.chave, total: x.total, rotulo: <Link href={urlPartido(x.chave)} className="link link-hover">{x.chave}</Link>,
        }))} />
        <Lista titulo="Estados mais abertos" vazio="Nenhuma abertura no período." itens={p.ufs.map((x) => ({
          chave: x.chave, total: x.total,
          rotulo: <Link href={urlUf(x.chave)} className="link link-hover">{nomeDoEstado(x.chave)} <span className="text-base-content/60">({x.chave})</span></Link>,
        }))} />
      </div>
      <div className="grid gap-4">
        <Lista titulo="Projetos mais abertos" vazio="Nenhuma abertura no período." itens={p.projetos.map((x) => ({
          chave: x.chave, total: x.total,
          rotulo: x.sigla && x.numero && x.ano
            ? <Link href={urlProjeto({ sigla: x.sigla, numero: x.numero, ano: x.ano })} className="link link-hover">
                {x.sigla} {x.numero}/{x.ano}{x.apelido && <span className="text-base-content/60"> · {x.apelido}</span>}
              </Link>
            : <span className="italic text-base-content/60">{x.chave}</span>,
        }))} />
        <Lista titulo="Votações mais abertas" vazio="Nenhuma abertura no período." itens={p.votacoes.map((x) => {
          const [casa, ...resto] = x.chave.split('-');
          const ok = x.sigla && x.numero && x.ano && (casa === 'camara' || casa === 'senado');
          return {
            chave: x.chave, total: x.total,
            rotulo: ok
              ? <Link href={urlVotacao({ sigla: x.sigla!, numero: x.numero!, ano: x.ano! }, casa as 'camara' | 'senado', resto.join('-'))} className="link link-hover">
                  {x.sigla} {x.numero}/{x.ano} · {casa === 'camara' ? 'Câmara' : 'Senado'}{x.turno ? `, ${x.turno}º turno` : ''}
                  {x.compartilhamentos > 0 && <span className="text-base-content/60"> · {numero(x.compartilhamentos)} compartilhamentos</span>}
                </Link>
              : <span className="italic text-base-content/60">votação removida</span>,
          };
        })} />
      </div>
      <p className="text-xs text-base-content/50">
        Projetos somam as aberturas da página do projeto e das votações dele. Parlamentares, temas, partidos e estados somam as aberturas da página deles e das citações deles. Nada aqui identifica visitantes:
        só totais por dia.
      </p>
    </div>
  );
}
