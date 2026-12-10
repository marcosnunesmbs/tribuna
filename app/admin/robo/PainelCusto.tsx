import Link from 'next/link';
import { Fragment } from 'react';
import type { PainelCusto as Painel } from '@/lib/dados';
import { formatarUsd } from '@/scripts/custo.mjs';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { salvarPrecoIaAcao } from '../acoes';

export const PERIODOS_CUSTO = ['7', '30', '90', 'tudo'] as const;
export type PeriodoCusto = (typeof PERIODOS_CUSTO)[number];

const numero = (n: number) => n.toLocaleString('pt-BR');
const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const ORIGEM: Record<string, string> = { api: 'informado pela API', tabela: 'estimado pelo catálogo do OpenRouter', manual: 'preço informado aqui' };

// Todos os dias do período, com zero onde não houve chamada (no "tudo", desde a primeira; até 180).
function serieCompleta(p: Painel) {
  const porDia = new Map(p.porDia.map((d) => [d.dia, d]));
  const primeiro = p.inicio ?? p.porDia[0]?.dia;
  if (!primeiro) return [];
  const dias: { dia: string; custo: number; chamadas: number }[] = [];
  const d = new Date(`${primeiro}T12:00:00Z`);
  const fim = new Date(`${p.hoje}T12:00:00Z`);
  while (d <= fim) {
    const dia = d.toISOString().slice(0, 10);
    dias.push(porDia.get(dia) ?? { dia, custo: 0, chamadas: 0 });
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dias.slice(-180);
}

function Cartao({ titulo, valor, nota }: { titulo: string; valor: string; nota: React.ReactNode }) {
  return (
    <div className="rounded-box border border-base-300 p-4">
      <h3 className="text-sm text-base-content/70">{titulo}</h3>
      <p className="font-serif text-2xl font-bold tabular-nums">{valor}</p>
      <p className="text-xs text-base-content/60">{nota}</p>
    </div>
  );
}

// Uma série só (custo por dia), na cor do tema; passar o mouse mostra o valor.
function Barras({ serie }: { serie: ReturnType<typeof serieCompleta> }) {
  const pico = Math.max(0, ...serie.map((s) => s.custo));
  const maximo = pico || 1;
  const passo = Math.ceil(serie.length / 8);
  return (
    <figure className="flex w-full flex-col items-stretch gap-2">
      <figcaption className="text-left text-sm font-semibold">
        Custo por dia <span className="font-normal text-base-content/60">({pico ? `máx. ${formatarUsd(pico)} num dia` : 'sem custo calculado no período'})</span>
      </figcaption>
      <div className="flex h-28 items-end gap-0.5 border-b border-base-300" role="img" aria-label="Custo da IA por dia">
        {serie.map((s) => (
          <div key={s.dia} className="group relative flex h-full flex-1 items-end"
            title={`${diaCurto(s.dia)}: ${formatarUsd(s.custo)} em ${s.chamadas} ${s.chamadas === 1 ? 'chamada' : 'chamadas'}`}>
            <div className="w-full rounded-t bg-primary/80 group-hover:bg-primary"
              style={{ height: `${(s.custo / maximo) * 100}%`, minHeight: s.custo ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="flex gap-0.5 text-[10px] text-base-content/60 tabular-nums">
        {serie.map((s, i) => <span key={s.dia} className="flex-1 overflow-visible whitespace-nowrap">{i % passo === 0 ? diaCurto(s.dia) : ''}</span>)}
      </div>
    </figure>
  );
}

// Preço por milhão de tokens para modelo sem preço (ou para corrigir o preço informado antes).
function FormPreco({ motor, modelo, preco, voltar }: { motor: string; modelo: string; preco: Painel['porModelo'][number]['preco']; voltar: string }) {
  const campo = (nome: string, rotulo: string, valor?: number, opcional = false) => (
    <label className="fieldset py-0">
      <span className="fieldset-legend text-xs">{rotulo}</span>
      <input name={nome} inputMode="decimal" required={!opcional} defaultValue={valor ?? ''} placeholder={opcional ? 'igual à entrada' : '0,30'}
        className="input input-sm w-24 sm:w-28" pattern="[0-9]+([.,][0-9]+)?" />
    </label>
  );
  return (
    <form action={salvarPrecoIaAcao} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="motor" value={motor} />
      <input type="hidden" name="modelo" value={modelo} />
      <input type="hidden" name="voltar" value={voltar} />
      {campo('entrada', 'Entrada (US$/M)', preco?.entrada)}
      {campo('entrada_cache', 'Cache (US$/M)', preco?.entradaCache, true)}
      {campo('saida', 'Saída (US$/M)', preco?.saida)}
      <BotaoEnviar className="btn btn-sm btn-primary">{preco ? 'Atualizar preço' : 'Salvar preço'}</BotaoEnviar>
    </form>
  );
}

export function PainelCusto({ p, periodo }: { p: Painel; periodo: PeriodoCusto }) {
  const voltar = `/admin/robo?custo=${periodo}#custo`;
  const porCitacao = p.publicadas ? (p.custo - p.testes) / p.publicadas : null;
  const semPrecoModelos = p.porModelo.filter((m) => m.semPreco > 0);
  return (
    <section id="custo" className="card scroll-mt-20 border border-base-300 bg-base-100">
      <div className="card-body gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="card-title font-serif">Custo da IA</h2>
          <div className="join" role="group" aria-label="Período do custo">
            {PERIODOS_CUSTO.map((n) => (
              <Link key={n} href={`/admin/robo?custo=${n}#custo`} scroll={false}
                className={`btn join-item btn-sm ${n === periodo ? 'btn-primary' : ''}`} aria-current={n === periodo ? 'page' : undefined}>
                {n === 'tudo' ? 'Tudo' : `${n} dias`}
              </Link>
            ))}
          </div>
        </div>

        {p.chamadas === 0 ? (
          <div role="status" className="alert alert-soft">
            US$ 0,00. Não houve uso de IA paga {p.dias ? `nos últimos ${p.dias} dias` : 'até agora'}.
            O registro começa nas chamadas feitas pelo Gemini, OpenRouter e Claude Code (execuções e testes).
          </div>
        ) : (
          <>
            {semPrecoModelos.length > 0 && (
              <div role="status" className="alert alert-warning alert-soft text-sm">
                {numero(p.semPreco)} {p.semPreco === 1 ? 'chamada está' : 'chamadas estão'} sem preço
                ({semPrecoModelos.map((m) => m.modelo).join(', ')}): o modelo não está no catálogo do OpenRouter.
                O total abaixo não as inclui; informe o preço na tabela por modelo.
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Cartao titulo="Total gasto" valor={formatarUsd(p.custo)}
                nota={p.testes ? <>inclui {formatarUsd(p.testes)} em testes do motor</> : 'execuções e testes do motor'} />
              <Cartao titulo="Chamadas à IA" valor={numero(p.chamadas)} nota="inclui a segunda tentativa de uma fala" />
              <Cartao titulo="Tokens" valor={numero(p.entrada + p.saida)}
                nota={<>{numero(p.entrada)} entrada{p.entradaCache ? ` (${numero(p.entradaCache)} do cache)` : ''} · {numero(p.saida)} saída</>} />
              <Cartao titulo="Por citação publicada" valor={porCitacao == null ? '—' : formatarUsd(porCitacao)}
                nota={p.publicadas ? `${numero(p.publicadas)} publicadas das falas analisadas no período` : 'nenhuma publicada das falas analisadas no período'} />
            </div>

            <Barras serie={serieCompleta(p)} />

            <div>
              <table className="table table-sm">
                <caption className="text-left text-sm font-semibold">Por modelo</caption>
                <thead>
                  <tr><th>Modelo</th><th className="w-px text-right"><abbr title="Chamadas" className="no-underline sm:hidden">Nº</abbr><span className="hidden sm:inline">Chamadas</span></th><th className="hidden w-px text-right sm:table-cell">Tokens</th><th className="w-px text-right">Custo</th></tr>
                </thead>
                <tbody>
                  {p.porModelo.map((m) => (
                    <Fragment key={`${m.motor}/${m.modelo}`}>
                      <tr className={`align-top ${m.semPreco > 0 || m.preco ? 'border-b-0' : ''}`}>
                        <td className="break-words">
                          <span className="font-medium">{m.modelo}</span> <span className="text-base-content/60">({m.motor})</span>
                          {m.origens.length > 0 && <p className="text-xs text-base-content/60">{m.origens.map((o) => ORIGEM[o] ?? o).join(' · ')}</p>}
                        </td>
                        <td className="text-right tabular-nums">{numero(m.chamadas)}</td>
                        <td className="hidden text-right tabular-nums sm:table-cell">{numero(m.entrada + m.saida)}</td>
                        <td className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {m.semPreco === m.chamadas ? '—' : formatarUsd(m.custo)}
                        </td>
                      </tr>
                      {(m.semPreco > 0 || m.preco) && (
                        <tr>
                          <td colSpan={4} className="pt-0">
                            {m.semPreco > 0 && <p className="mb-1 text-xs text-warning">{numero(m.semPreco)} sem preço. Informe o preço por milhão de tokens:</p>}
                            <FormPreco motor={m.motor} modelo={m.modelo} preco={m.preco} voltar={voltar} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-base-content/60">
              Valores em dólar. OpenRouter e Claude Code informam o custo de cada chamada; o Gemini (AI Studio) só informa
              os tokens, e o custo é estimado com o preço do mesmo modelo no catálogo do OpenRouter, sem a cota gratuita.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
