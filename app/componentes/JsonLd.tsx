import type { Citacao, Parlamentar, Tema } from '@/lib/dados';
import { URL_SITE, urlFoto, urlOficialParlamentar, urlParlamentar, urlTema } from '@/lib/site';

// Dados estruturados (schema.org) para buscadores. O texto da fala vai no JSON: o escape de "<"
// impede que um "</script>" no trecho feche a tag.
export function JsonLd({ dados }: { dados: Record<string, unknown> }) {
  const json = JSON.stringify({ '@context': 'https://schema.org', ...dados }).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

type Pessoa = Pick<Parlamentar, 'casa' | 'nome' | 'partido' | 'uf'> & { id: number | string };

export const pessoa = (p: Pessoa) => ({
  '@type': 'Person',
  name: p.nome,
  jobTitle: p.casa === 'camara' ? `Deputado(a) federal pelo ${p.uf}` : `Senador(a) pelo ${p.uf}`,
  affiliation: { '@type': 'Organization', name: p.partido },
  memberOf: { '@type': 'GovernmentOrganization', name: p.casa === 'camara' ? 'Câmara dos Deputados' : 'Senado Federal' },
  image: urlFoto(p.casa, p.id),
  url: `${URL_SITE}${urlParlamentar(p.casa, p.id, p.nome)}`,
  sameAs: urlOficialParlamentar(p.casa, p.id),
});

// Citação: o texto literal, quem disse, quando e a fonte oficial.
export const citacao = (c: Citacao, temas: Tema[]) => ({
  '@type': 'Quotation',
  text: c.trecho,
  inLanguage: 'pt-BR',
  url: `${URL_SITE}/citacao/${c.id}`,
  // Senado não informa a hora: só a data.
  dateCreated: c.horaConhecida ? `${c.data.slice(0, 16)}:00-03:00` : c.data.slice(0, 10),
  creator: pessoa({ casa: c.casa, id: c.parlamentarId, nome: c.parlamentar, partido: c.partido, uf: c.uf }),
  ...(c.linkTranscricao && { isBasedOn: c.linkTranscricao }),
  ...(c.temas.length && { keywords: c.temas.map((s) => temas.find((t) => t.slug === s)?.nome ?? s).join(', ') }),
});

export const paginaDoTema = (t: Tema, numeroDeCitacoes: number) => ({
  '@type': 'CollectionPage',
  name: t.nome,
  url: `${URL_SITE}${urlTema(t.slug)}`,
  inLanguage: 'pt-BR',
  ...(t.descricao && { description: t.descricao }),
  about: { '@type': 'Thing', name: t.nome, ...(t.tipo === 'projeto' && t.link && { sameAs: t.link }) },
  mainEntity: { '@type': 'ItemList', numberOfItems: numeroDeCitacoes },
});
