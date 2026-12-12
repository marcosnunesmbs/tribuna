import { ImageResponse } from 'next/og';
import { headers } from 'next/headers';
import { contar, ipDe } from '@/lib/contagem';
import { redeDaPrevia } from '@/lib/estatisticas.mjs';
import { CACHE_IMAGEM, Faixa, Marca, PAPEL, TAMANHO_OG, TINTA, fontes } from '@/lib/og';
import { CORES_CLARO } from '@/app/componentes/Simbolo';
import { URL_SITE, urlProjeto } from '@/lib/site';
import { slugProjeto } from '@/scripts/votacoes.mjs';
import { carregarProjeto, nomeProjeto, resultado } from './carregar';

// Cartão de compartilhamento da página do projeto: tipo, número, apelido, resumo curto (o do Tribuna ou a ementa,
// só se couber inteiro: nunca cortado) e o resultado da última votação do texto principal em cada Casa.
export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Número e apelido do projeto e o resultado das votações na Câmara e no Senado';

const TIPOS: Record<string, string> = {
  PL: 'Projeto de Lei', PLP: 'Projeto de Lei Complementar', PEC: 'Proposta de Emenda à Constituição',
  PDL: 'Projeto de Decreto Legislativo', MPV: 'Medida Provisória', PLN: 'Projeto de Lei do Congresso Nacional',
  PLS: 'Projeto de Lei do Senado',
};
const LIMITE_TEXTO = 230;

export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { projeto: p, votacoes } = await carregarProjeto(slug);
  const h = await headers();
  const rede = redeDaPrevia(h.get('user-agent') ?? '');
  if (rede) void contar({ evento: 'previa', pagina: 'projeto', alvo: slugProjeto(p), canal: rede }, ipDe(h)).catch(() => {});
  const lista = await fontes();

  const texto = [p.resumo, p.ementa].find((t) => t && t.length <= LIMITE_TEXTO) ?? null;
  const ultimas = (['camara', 'senado'] as const)
    .map((casa) => votacoes.find((v) => v.casa === casa && v.tipo === 'principal'))
    .filter((v) => v != null);
  const endereco = `${URL_SITE.replace(/^https?:\/\//, '')}${urlProjeto(p)}`;
  const nome = nomeProjeto(p);

  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <Faixa />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', padding: '0 80px', gap: 14 }}>
          <div style={{ display: 'flex', fontSize: 30, fontWeight: 600, color: CORES_CLARO.camara }}>{TIPOS[p.sigla] ?? p.sigla}</div>
          <div style={{ display: 'flex', fontFamily: 'Serif', fontWeight: 700, fontSize: p.apelido ? 84 : 104, lineHeight: 1, letterSpacing: -2 }}>{nome}</div>
          {p.apelido && <div style={{ display: 'flex', fontFamily: 'Serif', fontWeight: 700, fontSize: p.apelido.length > 40 ? 40 : 50, lineHeight: 1.1 }}>{p.apelido}</div>}
          {texto && <div style={{ display: 'flex', fontSize: 28, lineHeight: 1.3, opacity: 0.8, marginTop: 6 }}>{texto}</div>}
          {ultimas.length > 0 && (
            <div style={{ display: 'flex', gap: 16, marginTop: 14 }}>
              {ultimas.map((v) => {
                const cor = v.casa === 'camara' ? CORES_CLARO.camara : CORES_CLARO.senado;
                return (
                  <div key={v.casa} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 28, border: `3px solid ${cor}`, borderRadius: 999, padding: '6px 22px' }}>
                    <span style={{ fontWeight: 600, color: cor }}>{v.casa === 'camara' ? 'Câmara' : 'Senado'}</span>
                    <span>{`${resultado(p.sigla, v)}${v.nominal && v.sim + v.nao > 0 ? ` · ${v.sim} a ${v.nao}` : ''}`}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: '0 80px 36px 80px' }}>
          <Marca altura={56} fundo={PAPEL} />
          <div style={{ display: 'flex', fontSize: 20, opacity: 0.7 }}>{endereco}</div>
        </div>
      </div>
    ),
    { ...size, fonts: lista, headers: { 'Cache-Control': CACHE_IMAGEM } },
  );
}
