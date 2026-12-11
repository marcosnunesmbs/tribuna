'use client';
// Execução avulsa: parlamentares e/ou temas, período próprio e motor só desta execução.
// "Executar" só fica liberado depois da prévia (falas elegíveis e custo estimado) e enquanto o
// formulário continuar igual ao da prévia: mudou qualquer campo, precisa calcular de novo.
// A prévia é chamada direto (não envia o formulário): ação de formulário no React 19 reseta os campos
// no fim, e o "Executar" mandaria os filtros vazios. Só "Executar" envia o formulário.
import { startTransition, useActionState, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { formatarUsd } from '@/scripts/custo.mjs';
import { calcularPreviaAcao, executarAvulsaAcao, type ResultadoPrevia } from '../acoes';

type Opcao = { valor: string; nome: string; detalhe: string };
type Props = {
  parlamentares: Opcao[]; // valor = "casa:id_oficial"
  temas: Opcao[]; // valor = slug
  motores: { id: string; nome: string; disponivel: boolean; temModelo: boolean; modelo: string; padrao: string }[];
  padrao: { motor: string; limite: number; paralelo: number; de: string; ate: string };
  paraleloMax: number;
  rodando: boolean;
};

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function BotaoExecutar({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending || disabled} aria-busy={pending}>
      {pending && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
      Executar avulsa
    </button>
  );
}

// Lista inteira, sem caixa de rolagem. Com `marcarTodos`, a primeira linha marca ou desmarca todos.
function Escolhas({ titulo, nome, opcoes, marcados, alternar, marcarTodos, busca }: {
  titulo: string; nome: string; opcoes: Opcao[]; marcados: Set<string>; alternar: (v: string) => void;
  marcarTodos?: (todos: boolean) => void; busca?: boolean;
}) {
  const [filtro, setFiltro] = useState('');
  const f = semAcento(filtro.trim());
  const todos = opcoes.length > 0 && opcoes.every((o) => marcados.has(o.valor));
  return (
    <fieldset className="fieldset min-w-0 py-0">
      <legend className="fieldset-legend">
        {titulo} {marcados.size > 0 && <span className="badge badge-primary badge-sm">{marcados.size}</span>}
      </legend>
      {busca && (
        <input
          type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)}
          placeholder="Buscar por nome, partido ou UF" aria-label={`Buscar ${titulo.toLowerCase()}`}
          className="input input-sm w-full"
        />
      )}
      <div className="rounded-box border border-base-300 p-1">
        {marcarTodos && opcoes.length > 1 && (
          <label className="flex cursor-pointer items-center gap-2 rounded border-b border-base-300 px-2 py-1 hover:bg-base-200">
            <input
              type="checkbox" checked={todos} onChange={() => marcarTodos(!todos)}
              className="checkbox checkbox-sm checkbox-primary"
            />
            <span className="text-sm font-semibold">Todos</span>
          </label>
        )}
        {opcoes.map((o) => {
          // Escondido pela busca continua no formulário se estiver marcado.
          const visivel = !f || marcados.has(o.valor) || semAcento(`${o.nome} ${o.detalhe}`).includes(f);
          return (
            <label key={o.valor} className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-base-200 ${visivel ? '' : 'hidden'}`}>
              <input
                type="checkbox" name={nome} value={o.valor} checked={marcados.has(o.valor)}
                onChange={() => alternar(o.valor)} className="checkbox checkbox-sm checkbox-primary"
              />
              <span className="min-w-0 truncate text-sm">{o.nome}</span>
              {o.detalhe && <span className="ml-auto shrink-0 text-xs text-base-content/60">{o.detalhe}</span>}
            </label>
          );
        })}
        {opcoes.length === 0 && <p className="p-2 text-sm text-base-content/60">Nenhum ativo.</p>}
      </div>
    </fieldset>
  );
}

export function ExecucaoAvulsa({ parlamentares, temas, motores, padrao, paraleloMax, rodando }: Props) {
  const [selP, setSelP] = useState<Set<string>>(new Set());
  const [selT, setSelT] = useState<Set<string>>(new Set());
  const [de, setDe] = useState(padrao.de);
  const [ate, setAte] = useState(padrao.ate);
  const [motor, setMotor] = useState(padrao.motor);
  const [modelos, setModelos] = useState(() => Object.fromEntries(motores.map((m) => [m.id, m.modelo])));
  const [limite, setLimite] = useState(String(padrao.limite));
  const [paralelo, setParalelo] = useState(String(padrao.paralelo));
  const [resultado, pedirPrevia, calculando] = useActionState<ResultadoPrevia, FormData>(calcularPreviaAcao, null);
  const formRef = useRef<HTMLFormElement>(null);
  const calcular = () => {
    if (formRef.current) {
      const dados = new FormData(formRef.current);
      startTransition(() => pedirPrevia(dados));
    }
  };

  const alternar = (set: React.Dispatch<React.SetStateAction<Set<string>>>) => (v: string) =>
    set((s) => {
      const n = new Set(s);
      if (n.has(v)) n.delete(v);
      else n.add(v);
      return n;
    });

  const m = motores.find((x) => x.id === motor);
  const assinatura = useMemo(
    () => JSON.stringify([[...selP].sort(), [...selT].sort(), de, ate, motor, modelos[motor] ?? '', limite, paralelo]),
    [selP, selT, de, ate, motor, modelos, limite, paralelo],
  );
  const atual = resultado?.assinatura === assinatura ? resultado : null;
  const semFiltro = selP.size === 0 && selT.size === 0;

  return (
    <form ref={formRef} action={executarAvulsaAcao} className="flex flex-col gap-4">
      <input type="hidden" name="assinatura" value={assinatura} />
      <p className="text-sm text-base-content/70">
        Só os parlamentares e/ou temas escolhidos, num período de até 365 dias. Com
        parlamentar, coleta as falas deles no período; só com tema, analisa o que já está no banco. Nunca mexe em fala
        que já tem citação (pendente, publicada ou descartada). Com tema, a IA recebe só os temas escolhidos e também
        revê falas analisadas antes sem citação: serve para procurar um tema novo em falas antigas.
      </p>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Escolhas titulo="Parlamentares" nome="parlamentares" opcoes={parlamentares} marcados={selP} alternar={alternar(setSelP)} busca />
        <Escolhas
          titulo="Temas" nome="temas" opcoes={temas} marcados={selT} alternar={alternar(setSelT)}
          marcarTodos={(t) => setSelT(new Set(t ? temas.map((x) => x.valor) : []))}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="fieldset py-0">
          <span className="fieldset-legend">De</span>
          <input type="date" name="de" value={de} onChange={(e) => setDe(e.target.value)} max={ate} className="input w-full" />
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend">Até</span>
          <input type="date" name="ate" value={ate} onChange={(e) => setAte(e.target.value)} min={de} className="input w-full" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
        <label className="fieldset py-0">
          <span className="fieldset-legend">Motor</span>
          <select name="motor" value={motor} onChange={(e) => setMotor(e.target.value)} className="select w-full">
            {motores.map((x) => (
              <option key={x.id} value={x.id} disabled={!x.disponivel}>{x.nome}{x.disponivel ? '' : ' (indisponível)'}</option>
            ))}
          </select>
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend">Modelo</span>
          <input
            name="modelo" list={`modelos-${motor}`} autoComplete="off" disabled={!m?.temModelo}
            value={modelos[motor] ?? ''} placeholder={m?.padrao || 'modelo padrão'}
            onChange={(e) => setModelos((x) => ({ ...x, [motor]: e.target.value }))} className="input w-full"
          />
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend">Limite de falas</span>
          <input type="number" name="limite" min={1} max={500} value={limite} onChange={(e) => setLimite(e.target.value)} className="input w-28" />
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend">Paralelo</span>
          <select name="paralelo" value={paralelo} onChange={(e) => setParalelo(e.target.value)} className="select w-24">
            {Array.from({ length: paraleloMax }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      <div aria-live="polite">
        {resultado && !resultado.ok && resultado.assinatura === assinatura && (
          <div role="alert" className="alert alert-error alert-soft text-sm">{resultado.erro}</div>
        )}
        {atual?.ok && (
          <div role="status" className="alert alert-info alert-soft flex-col items-start gap-1 text-sm">
            <span><b>Prévia:</b> {atual.resumo} · {atual.motor}</span>
            <span>
              {atual.previa.total} {atual.previa.total === 1 ? 'fala elegível' : 'falas elegíveis'} já no banco;{' '}
              <b>{atual.previa.analisadas} {atual.previa.analisadas === 1 ? 'será analisada' : 'serão analisadas'}</b>{' '}
              (limite {limite}). Custo estimado:{' '}
              <b>{atual.previa.custo == null ? 'desconhecido (modelo sem preço)' : formatarUsd(atual.previa.custo)}</b>.
            </span>
            {selT.size > 0 && <span>Temas no pedido à IA: {atual.previa.temas.join(', ')}.</span>}
            {selP.size > 0 && (
              <span className="text-base-content/70">
                A coleta pode trazer falas novas no período: elas não entram nesta conta, mas entram na análise (até o limite).
              </span>
            )}
          </div>
        )}
        {resultado && resultado.assinatura !== assinatura && (
          <p className="text-sm text-base-content/60">O formulário mudou depois da prévia: calcule de novo para executar.</p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={calcular} className="btn btn-outline" disabled={semFiltro || calculando} aria-busy={calculando}>
          {calculando && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
          Calcular prévia
        </button>
        <BotaoExecutar disabled={!atual?.ok || rodando || calculando} />
      </div>
      {semFiltro && <p className="-mt-1 text-right text-xs text-base-content/60">Escolha ao menos um parlamentar ou um tema.</p>}
    </form>
  );
}
