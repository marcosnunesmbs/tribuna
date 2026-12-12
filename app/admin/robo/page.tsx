import { exigirAdmin } from '@/lib/admin';
import { type ColetaVotacoes, type Execucao, carregarColetasVotacoes, carregarParlamentares, carregarRobo, carregarTemas, custoDasExecucoes, painelCusto } from '@/lib/dados';
import { PERIODO_MAXIMO } from '@/lib/votacoes';
import { diaEmBrasilia } from '@/lib/estatisticas.mjs';
import { resumoFiltros } from '@/scripts/avulsa.mjs';
import { formatarUsd } from '@/scripts/custo.mjs';
import { CONFIG_PADRAO } from '@/scripts/execucao.mjs';
import { MOTORES, listarModelos, situacaoMotores } from '@/scripts/ia.mjs';
import { PARALELO_MAX } from '@/scripts/selecao.mjs';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { analisarPendentes, coletarVotacoesAgora, executarAgora, reanalisar, salvarRobo, salvarVotacoes, testarMotorAcao } from '../acoes';
import { Abas } from './Abas';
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

// Abas da página: cada uma carrega só o que mostra. ?aba= na URL (as ações voltam para a aba de onde vieram).
const ABAS = [
  ['executar', 'Executar'],
  ['avulsa', 'Avulsa'],
  ['motor', 'Motor'],
  ['agendamento', 'Agendamento'],
  ['custo', 'Custo da IA'],
  ['historico', 'Histórico'],
  ['votacoes', 'Votações'],
] as const;
type Aba = (typeof ABAS)[number][0];

// "2026-12-09T14:05:00" -> "09/12 14:05"
const quando = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : '—');
const ROTINA: Record<ColetaVotacoes['rotina'], string> = { votacoes: 'Votações', pauta: 'Pauta do dia', situacao: 'Situação dos projetos' };
const STATUS_COLETA: Record<ColetaVotacoes['status'], { rotulo: string; classe: string }> = {
  rodando: { rotulo: 'Rodando', classe: 'badge-info' },
  ok: { rotulo: 'Concluída', classe: 'badge-success' },
  erro: { rotulo: 'Erro', classe: 'badge-error' },
  interrompida: { rotulo: 'Interrompida', classe: 'badge-warning' },
};
// "2026-12-09" -> "09/12"
const diaCurto = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '');

function duracao(e: { inicio: string; fim: string | null }) {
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

export default async function Robo({ searchParams }: { searchParams: Promise<{ aba?: string; custo?: string }> }) {
  await exigirAdmin();
  const params = await searchParams;
  const aba: Aba = ABAS.some(([id]) => id === params.aba) ? (params.aba as Aba) : 'executar';
  const periodo: PeriodoCusto = PERIODOS_CUSTO.includes(params.custo as PeriodoCusto) ? (params.custo as PeriodoCusto) : '30';
  const comMotores = aba === 'motor' || aba === 'avulsa';
  const comModelos = Object.keys(MOTORES).filter((id) => MOTORES[id as keyof typeof MOTORES].tipo !== 'interno');
  const [{ config, execucoes, rodando, proxima, semAnalise, teste }, situacao, listas, custo, parlamentares, temas] = await Promise.all([
    carregarRobo(CONFIG_PADRAO),
    comMotores ? situacaoMotores() : null,
    // Sugestões para o campo de modelo (guardadas por 1 h em ia.mjs).
    comMotores
      ? Promise.all(comModelos.map(async (id) => [id, await listarModelos(id)] as const)).then((l) => Object.fromEntries(l) as Record<string, { id: string; nome: string }[]>)
      : null,
    aba === 'custo' ? painelCusto(periodo === 'tudo' ? null : Number(periodo), diaEmBrasilia()) : null,
    aba === 'avulsa' ? carregarParlamentares() : null,
    aba === 'avulsa' ? carregarTemas() : null,
  ]);
  const custoExecucao = aba === 'historico' ? await custoDasExecucoes(execucoes.map((e) => e.id)) : null;
  const votacoes = aba === 'votacoes' ? await carregarColetasVotacoes() : null;
  const atual = rodando ? execucoes.find((e) => e.status === 'rodando') : undefined;

  // Sugestões de modelo dos campos com list="modelos-<motor>" (aba Motor e Avulsa).
  const datalists = listas && Object.entries(listas).map(([id, l]) => l.length > 0 && (
    <datalist key={id} id={`modelos-${id}`}>
      {l.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
    </datalist>
  ));

  return (
    <div className="flex flex-col gap-4">
      <Atualizar ativo={rodando || Boolean(votacoes?.rodando)} />
      <h1 className="font-serif text-2xl font-bold">Robô e IA</h1>

      {/* Em qualquer aba: o que está rodando agora. */}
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

      <Abas abas={ABAS} ativa={aba}>
      {aba === 'executar' && (
        <div className="flex flex-col divide-y divide-base-300">
          <section className="flex flex-col gap-3 pb-6">
            <h2 className="font-serif text-lg font-bold">Coletar e analisar</h2>
            <p className="text-sm text-base-content/70">
              Coleta as falas dos parlamentares ativos e depois seleciona trechos das falas ainda não analisadas com o
              motor <b>{config.motor}</b>. O que a IA escolhe entra na fila como <b>pendente</b>: nada vai ao feed sem
              aprovação. Trecho que não existe palavra por palavra no texto oficial é descartado.
            </p>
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
          </section>

          <section className="flex flex-col gap-3 py-6">
            <h2 className="font-serif text-lg font-bold">Só analisar</h2>
            <form action={analisarPendentes} className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-base-content/70">
                {semAnalise > 0
                  ? `${semAnalise} ${semAnalise === 1 ? 'fala aguarda' : 'falas aguardam'} análise. Cada execução analisa até ${config.limite}.`
                  : 'Nenhuma fala aguardando análise.'}
              </p>
              {semAnalise > 0 && (
                <BotaoEnviar className="btn btn-outline" disabled={rodando} title="Só a análise, sem coletar falas novas">
                  Analisar {Math.min(semAnalise, config.limite)} agora com {config.motor}
                </BotaoEnviar>
              )}
            </form>
          </section>

          <section className="flex flex-col gap-3 pt-6">
            <h2 className="font-serif text-lg font-bold">Reanalisar falas já coletadas</h2>
            <p className="text-sm text-base-content/70">
              A execução só analisa falas novas. Para passar o motor atual em falas antigas (por exemplo, as escolhidas
              por palavras-chave antes da IA), devolva-as à seleção. Citações publicadas ou descartadas não mudam; as
              pendentes podem ser trocadas pelo trecho do novo motor ou removidas se ele não achar nada.
            </p>
            <form action={reanalisar} className="flex flex-wrap items-end gap-3">
              <label className="fieldset py-0">
                <span className="fieldset-legend">Falas dos últimos</span>
                <div className="join">
                  <input name="dias" type="number" min={1} max={365} defaultValue={30} className="input join-item w-20" />
                  <span className="join-item btn btn-disabled pointer-events-none">dias</span>
                </div>
              </label>
              <BotaoEnviar className="btn btn-outline" disabled={rodando}>Reanalisar com {config.motor}</BotaoEnviar>
            </form>
          </section>
        </div>
      )}

      {aba === 'avulsa' && situacao && parlamentares && temas && (
        <>
          {datalists}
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
        </>
      )}

      {aba === 'motor' && situacao && (
        <form action={salvarRobo} className="flex flex-col gap-4">
          <input type="hidden" name="secao" value="motor" />
          {datalists}
          <p className="text-sm text-base-content/70">
            Motor usado nas execuções (agora, agendadas e reanálise). A execução avulsa escolhe o seu na hora.
          </p>
          <div className="-mx-4 border-t border-base-300">
            {Object.entries(MOTORES).map(([id, m]) => {
              const s = situacao[id];
              return (
                <div key={id} className="flex flex-wrap items-center gap-3 border-b border-base-300 px-4 py-3 has-checked:bg-primary/5">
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

          {teste && (
            <div role="status" className={`alert alert-soft ${teste.ok ? 'alert-success' : 'alert-error'}`}>
              <span className="text-sm">
                <b>Teste de {teste.motor}</b> ({teste.quando}): {teste.mensagem}
              </span>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <BotaoEnviar formAction={testarMotorAcao} className="btn btn-outline">Testar motor selecionado</BotaoEnviar>
            <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
          </div>
        </form>
      )}

      {aba === 'agendamento' && (
        <form action={salvarRobo} className="flex flex-col gap-4">
          <input type="hidden" name="secao" value="agendamento" />
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="agendado" defaultChecked={config.agendamento.ativo} className="toggle toggle-primary" />
            <span>Executar sozinho periodicamente com {config.motor}</span>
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
            O motor é o da aba Motor. O agendador roda dentro do servidor do site e confere a cada minuto. Desligue num
            processo com <code>AGENDADOR=desligado</code>.
          </p>
          <div className="flex justify-end">
            <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
          </div>
        </form>
      )}

      {aba === 'custo' && custo && <PainelCusto p={custo} periodo={periodo} />}

      {aba === 'historico' && (
        <section className="flex flex-col gap-2">
          {execucoes.length === 0 && <p className="text-sm text-base-content/70">Nenhuma execução ainda.</p>}
          {execucoes.length > 0 && (
            <div className="-mx-4 border-t border-base-300">
              {execucoes.map((e) => (
                <details key={e.id} className="collapse collapse-arrow rounded-none border-b border-base-300" open={e.status === 'rodando'}>
                  <summary className="collapse-title flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className={`badge badge-sm ${STATUS[e.status].classe}`}>{STATUS[e.status].rotulo}</span>
                    <span className="font-medium">{quando(e.inicio)}</span>
                    <span className="text-base-content/70">{ORIGEM[e.origem]} · {e.motor} · {e.dias === 0 ? 'só análise' : `${e.dias} ${e.dias === 1 ? 'dia' : 'dias'}`}</span>
                    <span className="text-base-content/70">
                      {e.falasLidas} lidos · {e.analisadas} analisadas · <b className="text-base-content">{e.citacoesNovas} citações novas</b>
                      {e.rejeitadas > 0 && <> · {e.rejeitadas} descartadas</>}
                      {e.erros > 0 && <span className="text-error"> · {e.erros} erros</span>}
                    </span>
                    <CustoExecucao c={custoExecucao?.get(e.id)} />
                    <span className="text-base-content/50">{duracao(e)}</span>
                    {e.filtros && <span className="basis-full text-base-content/70">Filtros: {resumoFiltros(e.filtros)}</span>}
                  </summary>
                  <div className="collapse-content">
                    <pre className="max-h-96 overflow-auto rounded-box bg-base-200 p-3 text-xs whitespace-pre-wrap">{e.log || 'Sem registro.'}</pre>
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
      )}

      {aba === 'votacoes' && votacoes && (
        <div className="flex flex-col divide-y divide-base-300">
          <section className="flex flex-col gap-3 pb-6">
            <h2 className="font-serif text-lg font-bold">Coletar votações do Plenário</h2>
            <p className="text-sm text-base-content/70">
              Busca as votações do Plenário da Câmara e do Senado no período, com o voto de cada parlamentar, e liga
              cada uma ao projeto. Coletar de novo o mesmo período atualiza sem duplicar. Roda separada do robô de
              falas. Votação principal de projeto acompanhado entra na fila de resultados como <b>pendente</b>.
            </p>
            {votacoes.rodando && (
              <div role="status" className="alert alert-info alert-soft">
                <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                <span>Há uma coleta de votações rodando.</span>
              </div>
            )}
            <form action={coletarVotacoesAgora} className="flex flex-wrap items-end gap-3">
              <label className="fieldset py-0">
                <span className="fieldset-legend">De</span>
                <input name="de" type="date" required defaultValue={diaEmBrasilia(new Date(Date.now() - 2 * 86_400_000))} className="input w-40" />
              </label>
              <label className="fieldset py-0">
                <span className="fieldset-legend">Até</span>
                <input name="ate" type="date" required defaultValue={diaEmBrasilia()} className="input w-40" />
              </label>
              <BotaoEnviar className="btn btn-primary" disabled={votacoes.rodando}>Coletar agora</BotaoEnviar>
              <span className="label w-full whitespace-normal text-xs">Até {PERIODO_MAXIMO} dias por vez.</span>
            </form>
            <form action={coletarVotacoesAgora} className="flex flex-wrap gap-2">
              <BotaoEnviar name="rotina" value="pauta" className="btn btn-outline btn-sm" disabled={votacoes.rodando}>Ler a pauta de hoje</BotaoEnviar>
              <BotaoEnviar name="rotina" value="situacao" className="btn btn-outline btn-sm" disabled={votacoes.rodando}>Atualizar situação dos acompanhados</BotaoEnviar>
            </form>
          </section>

          <form action={salvarVotacoes} className="flex flex-col gap-3 py-6">
            <h2 className="font-serif text-lg font-bold">Agendamento</h2>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" name="agendado" defaultChecked={votacoes.config.agendamento.ativo} className="toggle toggle-primary" />
              <span>Coletar sozinho</span>
            </label>
            <p className="text-xs text-base-content/60">
              A cada 10 minutos enquanto houver sessão deliberativa em andamento numa das Casas; às 23h repassa os
              últimos 3 dias; às 7h lê a pauta do dia; às 6h atualiza a situação dos projetos acompanhados. Roda dentro
              do servidor do site, mesmo com o robô de falas ocupado. Desligue num processo com <code>AGENDADOR=desligado</code>.
            </p>
            <div className="flex justify-end">
              <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
            </div>
          </form>

          <section className="flex flex-col gap-2 pt-6">
            <h2 className="font-serif text-lg font-bold">Histórico</h2>
            {votacoes.coletas.length === 0 && <p className="text-sm text-base-content/70">Nenhuma coleta ainda.</p>}
            {votacoes.coletas.length > 0 && (
              <div className="-mx-4 border-t border-base-300">
                {votacoes.coletas.map((c) => (
                  <details key={c.id} className="collapse collapse-arrow rounded-none border-b border-base-300" open={c.status === 'rodando'}>
                    <summary className="collapse-title flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className={`badge badge-sm ${STATUS_COLETA[c.status].classe}`}>{STATUS_COLETA[c.status].rotulo}</span>
                      <span className="font-medium">{quando(c.inicio)}</span>
                      <span className="text-base-content/70">
                        {ORIGEM[c.origem]} · {ROTINA[c.rotina]}
                        {c.rotina === 'votacoes' && c.de && <> · {c.de === c.ate ? diaCurto(c.de) : `${diaCurto(c.de)} a ${diaCurto(c.ate)}`}</>}
                      </span>
                      <span className="text-base-content/70">
                        <b className="text-base-content">{c.novas} {c.rotina === 'votacoes' ? (c.novas === 1 ? 'votação nova' : 'votações novas') : (c.novas === 1 ? 'projeto atualizado' : 'projetos atualizados')}</b>
                        {c.rotina === 'votacoes' && <> · {c.votos} votos gravados</>}
                        {c.erros > 0 && <span className="text-error"> · {c.erros} {c.erros === 1 ? 'erro' : 'erros'}</span>}
                      </span>
                      <span className="text-base-content/50">{duracao(c)}</span>
                    </summary>
                    <div className="collapse-content">
                      <pre className="max-h-96 overflow-auto rounded-box bg-base-200 p-3 text-xs whitespace-pre-wrap">{c.log || 'Sem registro.'}</pre>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
      </Abas>
    </div>
  );
}
