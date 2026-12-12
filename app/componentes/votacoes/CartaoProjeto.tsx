// Projeto acompanhado numa lista (/projetos e página do tema): Casa, sigla, apelido ou ementa, situação e a
// barra da última votação principal. Sem votação ainda (só na pauta), sem barra.
import Link from 'next/link';
import { type ProjetoNaLista, nomeCasa } from '@/lib/dados';
import { urlProjeto } from '@/lib/site';
import { nomeProjeto, quando, tituloVotacao } from '../../projeto/[slug]/carregar';
import { BarraPlacar } from './BarraPlacar';

export function CartaoProjeto({ p }: { p: ProjetoNaLista }) {
  const casa = p.ultima?.casa ?? p.casaOrigem;
  const situacao = casa === 'senado' ? p.situacaoSenado ?? p.situacaoCamara : p.situacaoCamara ?? p.situacaoSenado;
  return (
    <article className="relative flex flex-col gap-2 border-b border-base-300 px-4 py-4 hover:bg-base-200/40">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {casa && <span className={`badge badge-sm ${casa === 'camara' ? 'badge-primary' : 'badge-secondary'}`}>{nomeCasa(casa)}</span>}
        {p.naPautaHoje && <span className="badge badge-info badge-soft badge-sm">na pauta hoje</span>}
        {p.ultima && <span className="text-base-content/70">{quando(p.ultima)}</span>}
      </div>
      <h2 className="font-serif text-lg font-bold leading-snug">
        <Link href={urlProjeto(p)} className="after:absolute after:inset-0">{nomeProjeto(p)}</Link>
        {p.apelido && <span className="font-sans text-base font-semibold text-base-content/80"> · {p.apelido}</span>}
      </h2>
      {!p.apelido && p.ementa && <p className="line-clamp-2 text-sm text-base-content/80">{p.ementa}</p>}
      {situacao && <p className="text-sm text-base-content/70">{situacao}</p>}
      {p.ultima && (
        <p className="text-sm font-semibold">
          {tituloVotacao(p.sigla, p.ultima)}
          {!p.ultima.nominal && <span className="font-normal text-base-content/70"> (votação simbólica)</span>}
        </p>
      )}
      {p.ultima?.nominal && <BarraPlacar p={p.ultima} quorum={p.ultima.quorum} compacta rotulo={tituloVotacao(p.sigla, p.ultima)} />}
    </article>
  );
}
