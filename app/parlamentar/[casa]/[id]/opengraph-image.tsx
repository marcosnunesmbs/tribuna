import { ImageResponse } from 'next/og';
import { nomeCasa } from '@/lib/dados';
import { Faixa, Marca, PAPEL, TAMANHO_OG, TINTA, fontes, fotoEmbutida } from '@/lib/og';
import { CORES_CLARO } from '@/app/componentes/Simbolo';
import { iniciais, urlFoto } from '@/lib/site';
import { cargo, carregarParlamentar } from './carregar';

// Cartão de compartilhamento da página do parlamentar: foto grande, nome, cargo e quantas citações.
export const size = TAMANHO_OG;
export const contentType = 'image/png';
export const alt = 'Foto oficial, nome, partido e número de citações do parlamentar';

export default async function Imagem({ params }: { params: Promise<{ casa: string; id: string }> }) {
  const { casa, id } = await params;
  const { parlamentar: p, citacoes } = await carregarParlamentar(casa, id);
  const [lista, foto] = await Promise.all([fontes(), fotoEmbutida(urlFoto(p.casa, p.id))]);
  const cor = p.casa === 'camara' ? CORES_CLARO.camara : CORES_CLARO.senado;

  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <Faixa />
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 56, padding: '0 80px' }}>
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- next/og só aceita <img>
            <img src={foto} width={300} height={300} style={{ borderRadius: 150, border: `8px solid ${cor}`, objectFit: 'cover', objectPosition: 'top' }} alt="" />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 300, height: 300, borderRadius: 150, background: cor, color: '#fff', fontSize: 110, fontWeight: 600 }}>
              {iniciais(p.nome)}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 12 }}>
            <div style={{ fontFamily: 'Serif', fontWeight: 700, fontSize: p.nome.length > 22 ? 58 : 72, lineHeight: 1.05, letterSpacing: -1 }}>{p.nome}</div>
            <div style={{ fontSize: 34, opacity: 0.8 }}>{`${cargo(p.casa)} · ${p.partido}-${p.uf} · ${nomeCasa(p.casa)}`}</div>
            <div style={{ display: 'flex', marginTop: 18, fontSize: 34 }}>
              <span style={{ fontWeight: 600, color: cor }}>{`${citacoes.length} ${citacoes.length === 1 ? 'citação' : 'citações'}`}</span>
              <span style={{ opacity: 0.8 }}>&nbsp;palavra por palavra, com fonte oficial</span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 80px 40px 80px' }}>
          <Marca altura={60} fundo={PAPEL} />
        </div>
      </div>
    ),
    { ...size, fonts: lista },
  );
}
