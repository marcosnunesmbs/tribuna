import type { MetadataRoute } from 'next';
import { mapaDoSite, mapaDosProjetos } from '@/lib/dados';
import { URL_SITE, urlParlamentar, urlPartido, urlProjeto, urlTema, urlUf, urlVotacao } from '@/lib/site';

// Lido do banco a cada pedido: só entra o que está publicado agora. Parlamentares e temas só
// aparecem se tiverem citação publicada (as páginas deles dão 404 sem isso). Projetos só os acompanhados,
// com as votações nominais (as simbólicas não têm quem votou).
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [citacoes, projetos] = await Promise.all([mapaDoSite(), mapaDosProjetos()]);
  const maisRecente = citacoes[0]?.alterado;
  // Data mais recente entre as citações de cada parlamentar e de cada tema.
  const parlamentares = new Map<string, string>();
  const temas = new Map<string, string>();
  const grupos = new Map<string, string>(); // partidos e estados
  const maior = (mapa: Map<string, string>, chave: string, data: string) => {
    if (!mapa.has(chave) || mapa.get(chave)! < data) mapa.set(chave, data);
  };
  for (const c of citacoes) {
    maior(parlamentares, urlParlamentar(c.casa, c.parlamentarId, c.parlamentar), c.alterado);
    for (const t of c.temas) maior(temas, urlTema(t), c.alterado);
    maior(grupos, urlPartido(c.partido), c.alterado);
    maior(grupos, urlUf(c.uf), c.alterado);
  }
  const item = (caminho: string, data?: string | null) => ({ url: `${URL_SITE}${caminho}`, ...(data && { lastModified: data }) });
  const projetoMaisRecente = projetos.map((p) => p.data ?? '').sort().at(-1) || undefined;
  return [
    item('/', maisRecente),
    item('/sobre'),
    // Índices do menu: mudam quando entra citação nova. A busca fica fora (sempre noindex).
    ...(citacoes.length > 0 ? [item('/parlamentares', maisRecente), item('/partidos', maisRecente), item('/temas', maisRecente)] : []),
    ...[...parlamentares].map(([caminho, data]) => item(caminho, data)),
    ...[...temas].map(([caminho, data]) => item(caminho, data)),
    ...[...grupos].map(([caminho, data]) => item(caminho, data)),
    ...citacoes.map((c) => item(`/citacao/${c.id}`, c.alterado)),
    ...(projetos.length > 0 ? [item('/projetos', projetoMaisRecente)] : []),
    ...projetos.flatMap((p) => [
      item(urlProjeto(p.ref), p.data),
      ...p.votacoes.map((v) => item(urlVotacao(p.ref, v.casa, v.idOficial), v.dia)),
    ]),
  ];
}
