import { cache } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import { type Casa, type ProjetoPublico, type VotacaoPublica, buscarProjeto, nomeCasa, tituloPublicado } from '@/lib/dados';
import type { ImagemResultado } from '@/lib/og';
import { urlProjeto, urlVotacao } from '@/lib/site';
import { lerSlug, resultadoPorExtenso } from '@/scripts/votacoes.mjs';

// Compartilhado pela página, metadados, imagem e páginas de votação. Projeto não acompanhado: 404.
// Sigla em maiúsculas (ou número com zeros) redireciona com 308 para o endereço canônico.
export const carregarProjeto = cache(async (slug: string, resto = '') => {
  const ref = lerSlug(decodeURIComponent(slug));
  if (!ref) notFound();
  const dados = await buscarProjeto(ref.sigla, ref.numero, ref.ano);
  if (!dados) notFound();
  if (!ref.canonico) permanentRedirect(`${urlProjeto(ref)}${resto}`);
  return dados;
});

export const nomeProjeto = (p: { sigla: string; numero: number; ano: number }) => `${p.sigla} ${p.numero}/${p.ano}`;

// "2026-12-10T23:29" -> "10/12/2026, 23h29" (Senado: sem hora, que a API não informa)
export function quando(v: Pick<VotacaoPublica, 'dataHora' | 'casa'>) {
  const d = `${v.dataHora.slice(8, 10)}/${v.dataHora.slice(5, 7)}/${v.dataHora.slice(0, 4)}`;
  return v.casa === 'camara' ? `${d}, ${v.dataHora.slice(11, 13)}h${v.dataHora.slice(14, 16)}` : d;
}

export const resultado = (sigla: string, v: Pick<VotacaoPublica, 'aprovada'>) => {
  const r = resultadoPorExtenso(sigla, v.aprovada);
  return r[0].toUpperCase() + r.slice(1);
};

export const tituloVotacao = (sigla: string, v: Pick<VotacaoPublica, 'casa' | 'turno' | 'aprovada'>) =>
  `${resultado(sigla, v)} ${v.casa === 'camara' ? 'na Câmara' : 'no Senado'}${v.turno ? ` em ${v.turno}º turno` : ''}`;

export const rotuloCasa = (c: Casa) => nomeCasa(c);
export const nomeVotante = (c: Casa) => (c === 'camara' ? 'deputado' : 'senador');

// Página oficial do projeto em cada Casa.
export const linkCamara = (id: number | null) => (id ? `https://www.camara.leg.br/propostas-legislativas/${id}` : null);
// No Senado o endereço usa o código da matéria, que só vem nas votações; sem votação lá, sem link.
export const linkSenado = (votacoes: VotacaoPublica[]) =>
  votacoes.find((v) => v.casa === 'senado' && v.linkOficial)?.linkOficial ?? null;

// Segmento da votação: "{casa}-{id oficial}"; o id da Câmara tem hífen ("2119881-412"), então corta no primeiro.
export function lerIdVotacao(id: string): { casa: Casa; idOficial: string } | null {
  const i = id.indexOf('-');
  const casa = id.slice(0, i);
  if (i < 0 || (casa !== 'camara' && casa !== 'senado')) return null;
  return { casa, idOficial: decodeURIComponent(id.slice(i + 1)) };
}

/** Projeto e votação para as imagens (sem os votos). 404 se não existe ou o projeto não é acompanhado. */
export async function carregarVotacaoLeve(slug: string, id: string) {
  const ref = lerIdVotacao(id);
  if (!ref) notFound();
  const { projeto, votacoes } = await carregarProjeto(slug, `/votacao/${id}`);
  const votacao = votacoes.find((v) => v.casa === ref.casa && v.idOficial === ref.idOficial);
  if (!votacao) notFound();
  return { projeto, votacao };
}

// Resumo só se for curto: na imagem o texto nunca é cortado.
const RESUMO_NA_IMAGEM = 140;

/** Dados da imagem do resultado: título publicado pelo admin ou, sem ele, o título montado da votação. */
export async function dadosDaImagem(p: ProjetoPublico, v: VotacaoPublica): Promise<ImagemResultado> {
  const titulo = (await tituloPublicado(v.id)) ?? tituloVotacao(p.sigla, v);
  return {
    casa: v.casa,
    quando: `${quando(v)}${v.turno ? ` · ${v.turno}º turno` : ''}`,
    projeto: nomeProjeto(p),
    subtitulo: p.apelido ?? (p.resumo && p.resumo.length <= RESUMO_NA_IMAGEM ? p.resumo : null),
    titulo,
    aprovada: v.aprovada,
    // Secreta também tem placar: os totais são públicos, só os votos de cada um não.
    placar: v.nominal ? { sim: v.sim, nao: v.nao, abstencao: v.abstencao, outros: v.outros + v.obstrucao, ausentes: v.ausentes } : null,
    quorum: v.quorum,
    caminho: urlVotacao(p, v.casa, v.idOficial),
  };
}
