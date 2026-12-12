import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirAdmin } from '@/lib/admin';
import { TIPOS_VOTACAO, type TipoVotacao, carregarProjetoAdmin, carregarTemas, marcarProjetoVisto } from '@/lib/dados';
import { urlProjeto } from '@/lib/site';
import { BotaoEnviar } from '../../../componentes/BotaoEnviar';
import { classificarProjetoAcao, corrigirVotacaoAcao, salvarProjetoAcao } from '../../acoes';

export const dynamic = 'force-dynamic';

const CASA = { camara: 'Câmara', senado: 'Senado' } as const;
const quando = (iso: string, casa: 'camara' | 'senado') =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}${casa === 'camara' ? ` ${iso.slice(11, 16)}` : ''}`;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const dados = await carregarProjetoAdmin(Number((await params).id));
  return { title: dados ? `${dados.projeto.sigla} ${dados.projeto.numero}/${dados.projeto.ano}` : 'Projeto' };
}

export default async function ProjetoAdmin({ params }: Props) {
  await exigirAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [dados, temas] = await Promise.all([carregarProjetoAdmin(id), carregarTemas()]);
  if (!dados) notFound();
  // Lido o que era novidade, a visita conta: na próxima vez só aparece o que chegar depois desta.
  await marcarProjetoVisto(id);
  const { projeto: p, votacoes } = dados;
  const ativos = temas.filter((t) => t.ativo);
  const { ia } = dados;
  // Sem tema ligado ainda, os sugeridos pela IA vêm marcados; depois, vale o que o admin salvou.
  const marcados = dados.temas.length || !ia ? dados.temas : ia.temas;
  const sugeridos = new Set(ia?.temas ?? []);
  const nomeTema = new Map(temas.map((t) => [t.slug, t.nome]));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href="/admin/projetos?aba=projetos" className="link text-sm">← Projetos</Link>
        <h1 className="font-serif text-2xl font-bold">{p.sigla} {p.numero}/{p.ano}{p.apelido ? ` · ${p.apelido}` : ''}</h1>
        <p className="text-sm text-base-content/70">
          {[p.situacaoCamara && `Câmara: ${p.situacaoCamara}`, p.situacaoSenado && `Senado: ${p.situacaoSenado}`].filter(Boolean).join(' · ') || 'Situação ainda não lida.'}
          {p.situacaoNova && <span className="badge badge-warning badge-sm ml-2" title="Desde a última vez que você abriu o projeto">mudou</span>}
        </p>
        {p.acompanhar && <Link href={urlProjeto(p)} target="_blank" className="link text-sm">Ver a página pública</Link>}
      </div>

      <section aria-labelledby="ia" className="flex flex-col gap-2 rounded-box border border-base-300 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ia" className="font-semibold">Temas sugeridos pela IA</h2>
          <form action={classificarProjetoAcao}>
            <input type="hidden" name="id" value={p.id} />
            <BotaoEnviar className="btn btn-ghost btn-sm">{ia ? 'Classificar de novo' : 'Classificar agora'}</BotaoEnviar>
          </form>
        </div>
        {ia ? (
          <>
            <p className="text-sm">
              {ia.temas.length ? ia.temas.map((s) => nomeTema.get(s) ?? s).join(', ') : 'Nenhum tema ativo serve.'}
              {ia.temaNovo && <> · tema novo: <b>{ia.temaNovo.nome}</b></>}
            </p>
            {ia.motivo && <p className="text-sm text-base-content/70">{ia.motivo}</p>}
            <p className="text-xs text-base-content/60">{ia.motor} · {ia.em.slice(8, 10)}/{ia.em.slice(5, 7)} {ia.em.slice(11, 16)}</p>
          </>
        ) : (
          <p className="text-sm text-base-content/70">
            Ainda não classificado. A coleta de votações e a da pauta classificam os projetos novos com o motor do robô.
          </p>
        )}
      </section>

      <form action={salvarProjetoAcao} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={p.id} />
        <input type="hidden" name="acompanharAntes" value={p.acompanhar ? '1' : '0'} />
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" name="acompanhar" defaultChecked={p.acompanhar} className="toggle toggle-primary" />
          <span>Acompanhar (página pública, lista de projetos e resultados no feed)</span>
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend">Apelido</span>
          <input name="apelido" defaultValue={p.apelido} maxLength={200} placeholder="ex.: PEC do ajuste fiscal" className="input w-full" />
          <span className="label whitespace-normal">Aparece no título dos resultados e na página. Vazio: só sigla e número.</span>
        </label>
        <label className="fieldset py-0">
          <span className="fieldset-legend">Resumo do Tribuna</span>
          <textarea name="resumo" defaultValue={p.resumo} maxLength={2000} rows={4} className="textarea w-full"
            placeholder="Em linguagem simples, o que o projeto muda. Aparece acima da ementa oficial." />
        </label>
        <fieldset className="fieldset py-0">
          <legend className="fieldset-legend">Temas</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {ativos.map((t) => (
              <label key={t.slug} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" name="temas" value={t.slug} defaultChecked={marcados.includes(t.slug)} className="checkbox checkbox-sm" />
                {t.nome}
                {sugeridos.has(t.slug) && <span className="badge badge-ghost badge-xs" title="Sugerido pela IA">IA</span>}
              </label>
            ))}
          </div>
        </fieldset>
        {ia?.temaNovo && (
          <fieldset className="fieldset flex flex-col gap-2 rounded-box border border-dashed border-base-300 p-3">
            <legend className="fieldset-legend">Tema novo sugerido pela IA</legend>
            <input type="hidden" name="temSugestao" value="1" />
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input type="checkbox" name="criarTema" defaultChecked className="checkbox checkbox-sm mt-0.5" />
              <span>Criar este tema (ativo) e ligar ao projeto ao salvar com &quot;Acompanhar&quot; marcado. Desmarque para recusar a sugestão.</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-base-content/70">Nome</span>
              <input name="temaNome" defaultValue={ia.temaNovo.nome} maxLength={80} className="input input-sm w-full" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-base-content/70">Descrição (orienta a IA)</span>
              <input name="temaDescricao" defaultValue={ia.temaNovo.descricao} maxLength={300} className="input input-sm w-full" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-base-content/70">Palavras-chave, separadas por vírgula</span>
              <textarea name="temaPalavras" defaultValue={ia.temaNovo.palavrasChave.join(', ')} rows={2} className="textarea textarea-sm w-full" />
            </label>
            <span className="text-xs text-base-content/60">O tema também passa a valer para o robô de falas. Dá para editar depois em Temas.</span>
          </fieldset>
        )}
        {p.ementa && (
          <details className="text-sm">
            <summary className="cursor-pointer text-base-content/70">Ementa oficial{p.autoria ? ' e autoria' : ''}</summary>
            <p className="mt-2">{p.ementa}</p>
            {p.autoria && <p className="mt-1 text-base-content/70">Autoria: {p.autoria}</p>}
          </details>
        )}
        <div className="flex justify-end">
          <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
        </div>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-lg font-bold">Votações ({votacoes.length})</h2>
        <p className="text-sm text-base-content/70">
          O tipo vem de regras sobre a descrição oficial. Corrija quando errar: a sua escolha vale sobre a regra e a coleta
          não a desfaz. Votação principal de projeto acompanhado gera um resultado pendente.
        </p>
        <ul className="-mx-4 border-t border-base-300">
          {votacoes.map((v) => (
            <li key={v.id} className="flex flex-col gap-2 border-b border-base-300 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className={`badge badge-sm ${v.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{CASA[v.casa]}</span>
                <span className="text-base-content/70">{quando(v.dataHora, v.casa)}</span>
                {v.turno && <span className="text-base-content/70">· {v.turno}º turno</span>}
                <span className="tabular-nums text-base-content/70">
                  · {v.nominal ? `Sim ${v.sim} · Não ${v.nao}` : 'simbólica'}
                  {v.aprovada != null && <> · {v.aprovada ? 'aprovada' : 'rejeitada'}</>}
                </span>
                {v.nova && <span className="badge badge-warning badge-sm" title="Coletada depois da última vez que você abriu o projeto">nova</span>}
                {v.revisar && <span className="badge badge-warning badge-soft badge-sm" title="A descrição cita outro projeto que o registrado pela Casa, ou a votação seguiu a apensação do dia">revisar</span>}
                {v.resultado && <span className="badge badge-ghost badge-sm">resultado {v.resultado}</span>}
              </div>
              <p className="text-sm">{v.descricao}</p>
              <form action={corrigirVotacaoAcao} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="votacao" value={v.id} />
                <select name="tipo" defaultValue={v.tipo} aria-label="Tipo da votação" className="select select-sm w-52">
                  {(Object.entries(TIPOS_VOTACAO) as [TipoVotacao, string][]).map(([t, rotulo]) => <option key={t} value={t}>{rotulo}</option>)}
                </select>
                <BotaoEnviar className="btn btn-ghost btn-sm">{v.revisar ? 'Confirmar' : 'Corrigir'}</BotaoEnviar>
                {v.tipoPeloAdmin && <span className="text-xs text-base-content/60">definido pelo admin</span>}
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
