import { exigirAdmin } from '@/lib/admin';
import { type Execucao, carregarParlamentares, carregarRobo, carregarTemas, custoDasExecucoes, painelCusto } from '@/lib/dados';
import { diaEmBrasilia } from '@/lib/estatisticas.mjs';
import { resumoFiltros } from '@/scripts/avulsa.mjs';
import { formatarUsd } from '@/scripts/custo.mjs';
import { CONFIG_PADRAO } from '@/scripts/execucao.mjs';
import { MOTORES, listarModelos, situacaoMotores } from '@/scripts/ia.mjs';
import { PARALELO_MAX } from '@/scripts/selecao.mjs';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { analisarPendentes, executarAgora, reanalisar, salvarRobo, testarMotorAcao } from '../acoes';
import { Atualizar } from './Atualizar';
import { ExecucaoAvulsa } from './ExecucaoAvulsa';
import { PERIODOS_CUSTO, PainelCusto, type PeriodoCusto } from './PainelCusto';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Robô e IA' };

const INTERVALOS = [1, 2, 3, 4, 6, 8, 12, 24, 48];
const ORIGEM: Record<Execucao['origem'], string> = { manual: 'Manual', agendada: 'Agendada', terminal: 'Terminal', avulsa: 'Avulsa' };
const STATUS: Record<Execucao['status'], { rotulo: string; classe: string }> = {
  rodando: { rotulo: 'Rodando', classe: 'badge-info' },
  ok: { rotulo: 'Concluída', classe: 'badge-success' },
  erro: { rotulo: 'Erro', classe: 'badge-error' },
  interrompida: { rotulo: 'Interrompida', classe: 'badge-warning' },
};

// "2026-12-09T14:05:00" -> "09/12 14:05"
const quando = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : '—');
function duracao(e: Execucao) {
  if (!e.fim) return '';
  const s = Math.max(0, Math.round((Date.parse(e.fim) - Date.parse(e.inicio)) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

// Custo de uma execução: soma das chamadas; "—" quando não chamou IA paga.
function CustoExecucao({ c }: { c?: { custo: number; chamadas: number; semPreco: number } }) {
  if (!c) return <span className="text-base-content/50" title="Sem chamadas à IA registradas">Custo —</span>;
  const tudoSemPreco = c.semPreco === c.chamadas;
  return (
    <span className="tabular-nums" title={`${c.chamadas} chamadas à IA${c.semPreco ? `, ${c.semPreco} sem preço` : ''}`}>
      Custo <b>{tudoSemPreco ? 'sem preço' : formatarUsd(c.custo)}</b>
      {c.semPreco > 0 && !tudoSemPreco && <span className="text-warning"> (+{c.semPreco} sem preço)</span>}
    </span>
  );
}

export default async function Robo({ searchParams }: { searchParams: Promise<{ custo?: string }> }) {
  await exigirAdmin();
  const pedido = (await searchParams).custo;
  const periodo: PeriodoCusto = PERIODOS_CUSTO.includes(pedido as PeriodoCusto) ? (pedido as PeriodoCusto) : '30';
  const comModelos = Object.keys(MOTORES).filter((id) => MOTORES[id as keyof typeof MOTORES].tipo !== 'interno');
  const [{ config, execucoes, rodando, proxima, semAnalise, teste }, situacao, listas, custo, parlamentares, temas] = await Promise.all([
    carregarRobo(CONFIG_PADRAO),
    situacaoMotores(),
    // Sugestões para o campo de modelo (guardadas por 1 h em ia.mjs).
    Promise.all(comModelos.map(async (id) => [id, await listarModelos(id)] as const)).then(Object.fromEntries),
    painelCusto(periodo === 'tudo' ? null : Number(periodo), diaEmBrasilia()),
    carregarParlamentares(),
    carregarTemas(),
  ]);
  const custoExecucao = await custoDasExecucoes(execucoes.map((e) => e.id));
  const atual = rodando ? execucoes.find((e) => e.status === 'rodando') : undefined;

  return (
    <div className="flex flex-col gap-6">
      <Atualizar ativo={rodando} />
      <h1 className="-mb-2 font-serif text-2xl font-bold">Robô e IA</h1>

      {/* Execução */}
      <section className="card border border-base-300 bg-base-100">
        <div className="card-body gap-3">
          <h2 className="card-title font-serif">Executar</h2>
          <p className="text-sm text-base-content/70">
            Cada execução coleta as falas dos parlamentares ativos e depois seleciona trechos das falas ainda não
            analisadas com o motor escolhido abaixo. O que a IA escolhe entra na fila como <b>pendente</b>: nada vai ao
            feed sem aprovação. Trecho que não existe palavra por palavra no texto oficial é descartado.
          </p>
          {atual ? (
            <div role="status" className="alert alert-info alert-soft">
              <span className="loading loading-spinner loading-sm" aria-hidden="true" />
              <span>
                Execução {ORIGEM[atual.origem].toLowerCase()} rodando desde {quando(atual.inicio)} com {atual.motor}:
                {' '}{atual.falasLidas} discursos lidos, {atual.analisadas} falas analisadas, {atual.citacoesNovas} citações novas.
              </span>
            </div>
          ) : rodando ? (
            <div role="status" className="alert alert-info alert-soft">Há uma execução rodando em outro processo.</div>
          ) : null}
          <form action={executarAgora} className="flex flex-wrap items-end gap-3">
            <label className="fieldset py-0">
              <span className="fieldset-legend">Coletar os últimos</span>
              <div className="join">
                <input name="dias" type="number" min={1} max={60} defaultValue={config.dias} className="input join-item w-20" />
                <span className="join-item btn btn-disabled pointer-events-none">dias</span>
              </div>
            </label>
            <BotaoEnviar className="btn btn-primary" disabled={rodando}>Executar agora</BotaoEnviar>
          </form>
          <form action={reanalisar} className="flex flex-col gap-2 rounded-box border border-base-300 p-3">
            <p className="text-sm">
              <b>Reanalisar falas já coletadas.</b> A execução só analisa falas novas. Para passar o motor atual em
              falas antigas (por exemplo, as escolhidas por palavras-chave antes da IA), devolva-as à seleção. Citações
              publicadas ou descartadas não mudam; as pendentes podem ser trocadas pelo trecho do novo motor ou removidas
              se ele não achar nada.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="fieldset py-0">
                <span className="fieldset-legend">Falas dos últimos</span>
                <div className="join">
                  <input name="dias" type="number" min={1} max={365} defaultValue={30} className="input join-item w-20" />
                  <span className="join-item btn btn-disabled pointer-events-none">dias</span>
                </div>
              </label>
              <BotaoEnviar className="btn btn-outline" disabled={rodando}>Reanalisar com {config.motor}</BotaoEnviar>
            </div>
          </form>
          <ExecucaoAvulsa
            parlamentares={parlamentares.filter((p) => p.ativo).map((p) => ({
              valor: `${p.casa}:${p.id}`, nome: p.nome, detalhe: `${p.partido}-${p.uf} · ${p.casa === 'senado' ? 'Senado' : 'Câmara'}`,
            }))}
            temas={temas.filter((t) => t.ativo).map((t) => ({ valor: t.slug, nome: t.nome, detalhe: t.tipo === 'projeto' ? 'projeto' : '' }))}
            motores={Object.entries(MOTORES).map(([id, m]) => ({
              id, nome: m.nome, disponivel: situacao[id].disponivel, temModelo: m.tipo !== 'interno',
              modelo: config.modelos[id] ?? '', padrao: m.modeloPadrao,
            }))}
            padrao={{
              motor: config.motor, limite: config.limite, paralelo: config.paralelo,
              de: diaEmBrasilia(new Date(Date.now() - 29 * 86_400_000)), ate: diaEmBrasilia(),
            }}
            paraleloMax={PARALELO_MAX}
            rodando={rodando}
          />
          <form action={analisarPendentes} className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-base-content/70">
              {semAnalise > 0
                ? `${semAnalise} ${semAnalise === 1 ? 'fala aguarda' : 'falas aguardam'} análise. Cada execução analisa até ${config.limite}.`
                : 'Nenhuma fala aguardando análise.'}
            </p>
            {semAnalise > 0 && (
              <BotaoEnviar className="btn btn-sm btn-outline" disabled={rodando} title="Só a análise, sem coletar falas novas">
                Analisar {Math.min(semAnalise, config.limite)} agora com {config.motor}
              </BotaoEnviar>
            )}
          </form>
        </div>
      </section>

      {/* Configuração */}
      <form action={salvarRobo} className="card border border-base-300 bg-base-100">
        <div className="card-body gap-4">
          <h2 className="card-title font-serif">Motor de seleção</h2>
          <div className="flex flex-col gap-2">
            {Object.entries(MOTORES).map(([id, m]) => {
              const s = situacao[id];
              return (
                <div key={id} className={`rounded-box border p-3 ${config.motor === id ? 'border-primary' : 'border-base-300'}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                      <input type="radio" name="motor" value={id} defaultChecked={config.motor === id} className="radio radio-primary radio-sm" />
                      <span className="font-medium">{m.nome}</span>
                      {s.disponivel
                        ? <span className="badge badge-success badge-soft badge-sm">disponível</span>
                        : <span className="badge badge-ghost badge-sm h-auto whitespace-normal">{s.motivo}</span>}
                    </label>
                    {m.tipo !== 'interno' && (
                      <input
                        name={`modelo_${id}`}
                        list={`modelos-${id}`}
                        autoComplete="off"
                        defaultValue={config.modelos[id] ?? ''}
                        placeholder={m.modeloPadrao || 'modelo padrão da ferramenta'}
                        aria-label={`Modelo do ${m.nome}`}
                        className="input input-sm w-full sm:w-72"
                      />
                    )}
                    {listas[id]?.length > 0 && (
                      <datalist id={`modelos-${id}`}>
                        {listas[id].map((x: { id: string; nome: string }) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                      </datalist>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-base-content/60">
            Chaves de API ficam no <code>.env.local</code> (<code>GEMINI_API_KEY</code>, <code>OPENROUTER_API_KEY</code>), nunca no
            banco. Claude Code e Antigravity usam a conta já logada na máquina e só rodam em ambiente local
            (em produção, só com <code>IA_CLI=1</code>).
          </p>

          <label className="fieldset max-w-md py-0">
            <span className="fieldset-legend">Análises em paralelo</span>
            <select name="paralelo" defaultValue={config.paralelo} className="select w-full">
              {Array.from({ length: PARALELO_MAX }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n === 1 ? '1 (uma fala por vez)' : `${n} falas ao mesmo tempo`}</option>
              ))}
            </select>
            <span className="label whitespace-normal">
              Mais rápido, mesmo custo por fala. Plano gratuito do Gemini e do OpenRouter tem limite de pedidos por
              minuto: acima de 2, espere erros 429. Não vale para palavras-chave.
            </span>
          </label>

          <h2 className="card-title mt-2 font-serif">Agendamento</h2>
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="agendado" defaultChecked={config.agendamento.ativo} className="toggle toggle-primary" />
            <span>Executar sozinho periodicamente</span>
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="fieldset py-0">
              <span className="fieldset-legend">A cada</span>
              <select name="intervalo" defaultValue={config.agendamento.intervaloHoras} className="select w-full">
                {INTERVALOS.map((h) => <option key={h} value={h}>{h === 1 ? '1 hora' : `${h} horas`}</option>)}
              </select>
            </label>
            <label className="fieldset py-0">
              <span className="fieldset-legend">Coletar os últimos (dias)</span>
              <input name="dias" type="number" min={1} max={60} defaultValue={config.dias} className="input w-full" />
            </label>
            <label className="fieldset py-0">
              <span className="fieldset-legend">Falas analisadas por execução</span>
              <input name="limite" type="number" min={1} max={500} defaultValue={config.limite} className="input w-full" />
              <span className="label whitespace-normal">Limita o custo da IA. O que sobrar fica para a próxima.</span>
            </label>
          </div>
          <p className="text-xs text-base-content/60">
            {config.agendamento.ativo
              ? `Próxima execução: ${proxima ? `por volta de ${quando(proxima)}` : 'em até 1 minuto'}. `
              : 'Agendamento desligado. '}
            O agendador roda dentro do servidor do site e confere a cada minuto. Desligue num processo com{' '}
            <code>AGENDADOR=desligado</code>.
          </p>

          {teste && (
            <div role="status" className={`alert alert-soft ${teste.ok ? 'alert-success' : 'alert-error'}`}>
              <span className="text-sm">
                <b>Teste de {teste.motor}</b> ({teste.quando}): {teste.mensagem}
              </span>
            </div>
          )}
          <div className="card-actions justify-end gap-2">
            <BotaoEnviar formAction={testarMotorAcao} className="btn btn-outline">Testar motor selecionado</BotaoEnviar>
            <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
          </div>
        </div>
      </form>

      <PainelCusto p={custo} periodo={periodo} />

      {/* Histórico */}
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-xl font-bold">Execuções recentes</h2>
        {execucoes.length === 0 && <div className="alert alert-soft">Nenhuma execução ainda.</div>}
        {execucoes.map((e) => (
          <details key={e.id} className="collapse collapse-arrow border border-base-300 bg-base-100" open={e.status === 'rodando'}>
            <summary className="collapse-title flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className={`badge badge-sm ${STATUS[e.status].classe}`}>{STATUS[e.status].rotulo}</span>
              <span className="font-medium">{quando(e.inicio)}</span>
              <span className="text-base-content/70">{ORIGEM[e.origem]} · {e.motor} · {e.dias === 0 ? 'só análise' : `${e.dias} ${e.dias === 1 ? 'dia' : 'dias'}`}</span>
              <span className="text-base-content/70">
                {e.falasLidas} lidos · {e.analisadas} analisadas · <b className="text-base-content">{e.citacoesNovas} citações novas</b>
                {e.rejeitadas > 0 && <> · {e.rejeitadas} descartadas</>}
                {e.erros > 0 && <span className="text-error"> · {e.erros} erros</span>}
              </span>
              <CustoExecucao c={custoExecucao.get(e.id)} />
              <span className="text-base-content/50">{duracao(e)}</span>
              {e.filtros && <span className="basis-full text-base-content/70">Filtros: {resumoFiltros(e.filtros)}</span>}
            </summary>
            <div className="collapse-content">
              <pre className="max-h-96 overflow-auto rounded-box bg-base-200 p-3 text-xs whitespace-pre-wrap">{e.log || 'Sem registro.'}</pre>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
