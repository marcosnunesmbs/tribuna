import { ImageResponse } from 'next/og';
import { CORES_CLARO } from '@/app/componentes/Simbolo';
import { Faixa, Marca, PAPEL, TAMANHO_OG, TINTA, fontes } from '@/lib/og';
import { type TipoGrupo, carregarGrupo, contagemGrupo } from './carregar';

// Cartão de compartilhamento das páginas de partido e de estado.
const tamanhoDoNome = (n: number) => (n <= 14 ? 120 : n <= 24 ? 92 : 72);

export async function imagemDoGrupo(tipo: TipoGrupo, segmento: string) {
  const [g, lista] = await Promise.all([carregarGrupo(tipo, segmento), fontes()]);
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <Faixa />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', padding: '0 88px', gap: 18 }}>
          <div style={{ fontSize: 32, color: CORES_CLARO.camara, fontWeight: 600 }}>{tipo === 'uf' ? `Estado · ${g.valor}` : 'Partido'}</div>
          <div style={{ fontFamily: 'Serif', fontWeight: 700, fontSize: tamanhoDoNome(g.titulo.length), lineHeight: 1.05, letterSpacing: -2 }}>
            {g.titulo}
          </div>
          <div style={{ fontSize: 36, opacity: 0.8, marginTop: 10 }}>
            {`${contagemGrupo(g.citacoes.length, g.parlamentares.length)}, palavra por palavra`}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 88px 40px 88px' }}>
          <div style={{ fontSize: 26, opacity: 0.65 }}>O que deputados e senadores disseram, com fonte oficial</div>
          <Marca altura={60} fundo={PAPEL} />
        </div>
      </div>
    ),
    { ...TAMANHO_OG, fonts: lista },
  );
}
