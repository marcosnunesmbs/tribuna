import type { Metadata } from 'next';

// Endereço público do site, para links absolutos nas meta tags (og:url, og:image).
// Em produção, defina SITE_URL (ex.: https://tribuna.org.br).
export const URL_SITE = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export const NOME_SITE = 'Tribuna';
export const DESCRICAO_SITE = 'Falas de deputados e senadores, palavra por palavra, com link para a fonte oficial.';

// O Next não mescla openGraph de pai e filho: cada página que define openGraph parte desta base.
export const OG_BASE = { siteName: NOME_SITE, locale: 'pt_BR' } satisfies Metadata['openGraph'];

// Foto oficial de cada Casa, montada pelo id oficial (o mesmo que as APIs devolvem em urlFoto/UrlFotoParlamentar).
export function urlFoto(casa: 'camara' | 'senado', id: number | string) {
  return casa === 'camara'
    ? `https://www.camara.leg.br/internet/deputado/bandep/${id}.jpg`
    : `https://www.senado.leg.br/senadores/img/fotos-oficiais/senador${id}.jpg`;
}

// "Educação Pública" -> "educacao-publica". Usado no slug dos temas e no nome dos endereços.
export const slugificar = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Página do parlamentar: a Casa e o id oficial identificam; o nome é só para ler.
export const urlParlamentar = (casa: 'camara' | 'senado', id: number | string, nome: string) =>
  `/parlamentar/${casa}/${id}-${slugificar(nome)}`;

export const urlTema = (slug: string) => `/tema/${slug}`;

// Partido pela sigla ("PCdoB" -> /partido/pcdob) e estado pela UF ("DF" -> /uf/df).
export const urlPartido = (sigla: string) => `/partido/${slugificar(sigla)}`;
export const urlUf = (uf: string) => `/uf/${uf.toLowerCase()}`;
// Projeto e votação: /projeto/pec-26-2026 e /projeto/pec-26-2026/votacao/camara-2119881-412.
type RefProjeto = { sigla: string; numero: number; ano: number };
export const urlProjeto = (p: RefProjeto) => `/projeto/${p.sigla.toLowerCase()}-${p.numero}-${p.ano}`;
export const urlVotacao = (p: RefProjeto, casa: 'camara' | 'senado', idOficial: string) =>
  `${urlProjeto(p)}/votacao/${casa}-${encodeURIComponent(idOficial)}`;
export const urlProjetos = '/projetos';

// Página oficial do parlamentar na Casa (dados estruturados, sameAs).
export const urlOficialParlamentar = (casa: 'camara' | 'senado', id: number | string) =>
  casa === 'camara'
    ? `https://www.camara.leg.br/deputados/${id}`
    : `https://www25.senado.leg.br/web/senadores/senador/-/perfil/${id}`;

export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}
