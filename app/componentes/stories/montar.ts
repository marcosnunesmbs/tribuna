// Servidor: escolhe as citações da janela de novidades e monta o que o leitor de stories usa.
// O navegador decide o que é novo cruzando com a lista de vistas dele (lib/vistos.mjs).
import { rotuloTexto } from '@/app/Card';
import { type Citacao, type Tema, dataDaFala, linkNoPonto } from '@/lib/dados';
import { linksDeCompartilhamento } from '@/lib/compartilhar.mjs';
import { URL_SITE, urlProjeto } from '@/lib/site';
import { lerParametro } from '@/lib/dados';
import { JANELA_DIAS, MAX_ITENS, naJanela } from '@/lib/vistos.mjs';
import type { Story } from './tipos';

/** Dias da janela de novidades: configuração `stories_dias` do painel (/admin/configuracoes). */
export const diasDasNovidades = () => lerParametro('stories_dias', JANELA_DIAS);

export function montarStories(citacoes: Citacao[], temas: Tema[], dias: number, agora = Date.now()): Story[] {
  const nomes = new Map(temas.map((t) => [t.slug, t.nome]));
  return citacoes
    .filter((c) => c.status === 'publicada' && naJanela(c.data, agora, dias))
    .sort((a, b) => b.publicadaEm - a.publicadaEm)
    .slice(0, MAX_ITENS)
    .map((c) => ({
      id: c.id,
      parlamentarId: c.parlamentarId,
      casa: c.casa,
      parlamentar: c.parlamentar,
      partido: c.partido,
      uf: c.uf,
      data: c.data,
      quando: dataDaFala(c),
      publicadaEm: c.publicadaEm,
      trecho: c.trecho,
      temas: c.temas.map((slug) => ({ slug, nome: nomes.get(slug) ?? slug })),
      projetos: c.projetos.map((p) => ({
        href: urlProjeto(p), nome: p.apelido || `${p.sigla} ${p.numero}/${p.ano}`, titulo: `${p.sigla} ${p.numero}/${p.ano}`,
      })),
      fonte: c.linkTranscricao ? { href: c.linkTranscricao, rotulo: rotuloTexto(c) } : null,
      video: c.linkTrechoVideo ?? linkNoPonto(c),
      links: linksDeCompartilhamento(c, URL_SITE),
    }));
}
