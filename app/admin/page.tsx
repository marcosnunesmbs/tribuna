import Link from 'next/link';
import { exigirAdmin } from '@/lib/admin';
import { STATUS, Status, assinaturaPendentes, carregarFila, dataDaFala, linkNoPonto, minutagem, nomeCasa } from '@/lib/dados';
import { rotuloTexto } from '../Card';
import { Avatar } from '../componentes/Avatar';
import { BotaoEnviar } from '../componentes/BotaoEnviar';
import { definirStatus, excluirDescartada, projetosDaCitacaoAcao, publicarTodas } from './acoes';

export const dynamic = 'force-dynamic';
const POR_PAGINA = 30;
const JANELA = 400; // caracteres mostrados antes e depois do trecho
const ROTULO: Record<Status, string> = { pendente: 'Pendentes', publicada: 'Publicadas', descartada: 'Descartadas' };

type Props = { searchParams: Promise<{ status?: string; pagina?: string }> };

// Mostra o parágrafo com o trecho destacado. Se o trecho não estiver no parágrafo,
// avisa: a regra é citação literal, e isso não deveria acontecer.
function Contexto({ trecho, contexto }: { trecho: string; contexto: string }) {
  const i = contexto.indexOf(trecho);
  if (i < 0) {
    return (
      <>
        <div role="alert" className="alert alert-error alert-soft">
          O trecho não aparece literalmente no parágrafo. Descarte.
        </div>
        <p className="font-serif leading-relaxed">{contexto}</p>
      </>
    );
  }
  const fim = i + trecho.length;
  const completo = (
    <p className="font-serif leading-relaxed">
      {contexto.slice(0, i)}<mark>{trecho}</mark>{contexto.slice(fim)}
    </p>
  );
  if (contexto.length <= JANELA * 3) return completo;
  // Parágrafo longo: mostra os arredores do trecho e deixa o resto recolhido.
  const de = Math.max(0, contexto.lastIndexOf(' ', Math.max(0, i - JANELA)));
  const ate = contexto.indexOf(' ', fim + JANELA);
  return (
    <>
      <p className="font-serif leading-relaxed">
        {de > 0 && '… '}{contexto.slice(de, i).trimStart()}<mark>{trecho}</mark>
        {contexto.slice(fim, ate < 0 ? undefined : ate)}{ate >= 0 && ' …'}
      </p>
      <details className="collapse collapse-arrow border border-base-300 bg-base-200">
        <summary className="collapse-title min-h-0 py-2 text-sm">
          Ver parágrafo inteiro ({contexto.length.toLocaleString('pt-BR')} caracteres)
        </summary>
        <div className="collapse-content">{completo}</div>
      </details>
    </>
  );
}

export default async function Fila({ searchParams }: Props) {
  await exigirAdmin();
  const sp = await searchParams;
  const status: Status = STATUS.includes(sp.status as Status) ? (sp.status as Status) : 'pendente';
  const pedida = Math.max(1, Math.floor(Number(sp.pagina)) || 1);
  let { citacoes: lista, contagem, temas, acompanhados } = await carregarFila(status, POR_PAGINA, (pedida - 1) * POR_PAGINA);
  const paginas = Math.max(1, Math.ceil(contagem[status] / POR_PAGINA));
  const pagina = Math.min(paginas, pedida);
  // Página além do fim (ex.: depois de esvaziar a última): mostra a última que existe.
  if (pagina !== pedida) lista = (await carregarFila(status, POR_PAGINA, (pagina - 1) * POR_PAGINA)).citacoes;
  const aqui = `/admin?status=${status}&pagina=${pagina}`;
  const nomeTema = (slug: string) => temas.find((t) => t.slug === slug)?.nome ?? slug;
  const pendentes = status === 'pendente' ? await assinaturaPendentes() : null;

  // Ação em massa ou irreversível: o botão abre uma caixa com a confirmação (sem diálogo do navegador).
  const confirmar = (rotulo: string, classe: string, aviso: React.ReactNode, form: React.ReactNode) => (
    <details className="dropdown dropdown-end">
      <summary className={`btn btn-sm ${classe}`}>{rotulo}</summary>
      <div className="dropdown-content z-10 mt-2 flex w-72 flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 text-sm shadow">
        <p>{aviso}</p>
        {form}
      </div>
    </details>
  );

  const botao = (id: string, novo: Status, rotulo: string, classe: string) => (
    <form action={definirStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={novo} />
      <input type="hidden" name="de" value={status} />
      <input type="hidden" name="voltar" value={aqui} />
      <BotaoEnviar className={`btn btn-sm ${classe}`}>{rotulo}</BotaoEnviar>
    </form>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold">Fila de aprovação</h1>
        <div role="tablist" className="tabs tabs-border">
          {STATUS.map((s) => (
            <Link key={s} href={`/admin?status=${s}`} role="tab" aria-selected={s === status}
              className={`tab gap-2 ${s === status ? 'tab-active' : ''}`}>
              {ROTULO[s]}
              <span className={`badge badge-sm ${s === 'pendente' && contagem[s] ? 'badge-primary' : 'badge-ghost'}`}>
                {contagem[s]}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {pendentes && pendentes.ids.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {confirmar(`Publicar todas (${pendentes.ids.length})`, 'btn-primary', <>
            Publica no feed as {pendentes.ids.length} pendentes{paginas > 1 && ', inclusive as das outras páginas'}, sem
            revisão uma a uma. Se o robô mudar a fila antes do clique, nada é publicado.
          </>, (
            <form action={publicarTodas}>
              <input type="hidden" name="assinatura" value={pendentes.assinatura} />
              <BotaoEnviar className="btn btn-primary btn-sm w-full">Sim, publicar {pendentes.ids.length}</BotaoEnviar>
            </form>
          ))}
        </div>
      )}
      {status === 'descartada' && contagem.descartada > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {confirmar(`Excluir todas (${contagem.descartada})`, 'btn-error btn-outline', <>
            Apaga para sempre as {contagem.descartada} descartadas. Não dá para desfazer. As falas continuam no banco e o
            robô não traz essas citações de volta, a não ser num &ldquo;Reanalisar&rdquo;.
          </>, (
            <form action={excluirDescartada}>
              <BotaoEnviar className="btn btn-error btn-sm w-full">Sim, excluir {contagem.descartada}</BotaoEnviar>
            </form>
          ))}
        </div>
      )}

      {lista.length === 0 && (
        <div className="alert alert-soft">
          <span>
            Nada aqui.{status === 'pendente' && <> Rode <code>npm run importar</code> para trazer falas novas.</>}
          </span>
        </div>
      )}
      {lista.length > 0 && <div className="-mx-4 border-t border-base-300">
      {lista.map((c) => (
        <article key={c.id} className="flex flex-col gap-3 border-b border-base-300 px-4 py-4">
            <div className="flex items-center gap-3">
              <Avatar casa={c.casa} id={c.parlamentarId} nome={c.parlamentar} />
              <p className="text-sm text-base-content/70">
                <strong className="text-base-content">{c.parlamentar}</strong> · {c.partido}-{c.uf} ·{' '}
                <span className={`badge badge-sm ${c.casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(c.casa)}</span> ·{' '}
                {dataDaFala(c)}{c.segundoVideo != null && <> (aos {minutagem(c.segundoVideo)} do vídeo)</>} · {c.tipoDiscurso}
              </p>
            </div>
            {(c.temas.length > 0 || c.projetos.length > 0) && (
              <div className="flex flex-wrap gap-2">
                {c.projetos.map((p) => (
                  <span key={p.id} className="badge badge-soft badge-neutral badge-sm">{p.apelido || `${p.sigla} ${p.numero}/${p.ano}`}</span>
                ))}
                {c.temas.map((t) => <span key={t} className="badge badge-outline badge-sm">{nomeTema(t)}</span>)}
              </div>
            )}
            {acompanhados.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer text-base-content/70">
                  Projetos {c.projetos.length ? `(${c.projetos.length})` : '(nenhum)'}: tirar ou pôr
                </summary>
                <form action={projetosDaCitacaoAcao} className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="voltar" value={aqui} />
                  {acompanhados.map((p) => (
                    <label key={p.id} className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" name="projetos" value={p.id} defaultChecked={c.projetos.some((x) => x.id === p.id)} className="checkbox checkbox-sm" />
                      {p.sigla} {p.numero}/{p.ano}{p.apelido ? ` · ${p.apelido}` : ''}
                    </label>
                  ))}
                  <BotaoEnviar className="btn btn-ghost btn-sm">Salvar projetos</BotaoEnviar>
                </form>
              </details>
            )}
            <Contexto trecho={c.trecho} contexto={c.contexto} />
            {c.motor && c.motor !== 'palavras-chave' && (
              <p className="text-xs text-base-content/60">
                Escolhida por <b>{c.motor}</b>{c.motivo && <>: {c.motivo}</>}
              </p>
            )}
            <div className="flex flex-wrap gap-4 text-sm">
              {c.linkTranscricao && (
                <a href={c.linkTranscricao} target="_blank" rel="noreferrer" className="link link-primary">{rotuloTexto(c)} ↗</a>
              )}
              {c.linkTrechoVideo && (
                <a href={c.linkTrechoVideo} target="_blank" rel="noreferrer" className="link link-primary">Vídeo da fala ↗</a>
              )}
              {linkNoPonto(c) && (
                <a href={linkNoPonto(c)!} target="_blank" rel="noreferrer" className="link link-primary">
                  {c.segundoVideo != null ? `Vídeo em ${minutagem(c.segundoVideo)} ↗` : 'Vídeo da sessão ↗'}
                </a>
              )}
              {status === 'publicada' && <Link href={`/citacao/${c.id}`} className="link link-primary">Ver no feed</Link>}
            </div>
            <div className="flex flex-wrap gap-2">
              {status !== 'publicada' && botao(c.id, 'publicada', 'Publicar', 'btn-primary')}
              {status !== 'descartada' &&
                botao(c.id, 'descartada', status === 'publicada' ? 'Tirar do feed' : 'Descartar', 'btn-outline')}
              {status !== 'pendente' && botao(c.id, 'pendente', 'Voltar para pendente', 'btn-ghost')}
              {status === 'descartada' && confirmar('Excluir', 'btn-ghost text-error',
                'Apaga esta citação para sempre. Não dá para desfazer.', (
                  <form action={excluirDescartada}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="voltar" value={aqui} />
                    <BotaoEnviar className="btn btn-error btn-sm w-full">Sim, excluir</BotaoEnviar>
                  </form>
                ))}
            </div>
        </article>
      ))}
      </div>}
      {paginas > 1 && (
        <nav className="join self-center" aria-label="Páginas">
          {pagina > 1 ? <Link href={`/admin?status=${status}&pagina=${pagina - 1}`} className="join-item btn btn-sm">← Anterior</Link>
            : <span className="join-item btn btn-sm btn-disabled">← Anterior</span>}
          <span className="join-item btn btn-sm pointer-events-none">{pagina} de {paginas}</span>
          {pagina < paginas ? <Link href={`/admin?status=${status}&pagina=${pagina + 1}`} className="join-item btn btn-sm">Próxima →</Link>
            : <span className="join-item btn btn-sm btn-disabled">Próxima →</span>}
        </nav>
      )}
    </div>
  );
}
