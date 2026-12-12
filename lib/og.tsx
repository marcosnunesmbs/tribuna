// Imagens geradas com next/og: compartilhamento (og:image), favicon e arquivos da marca.
// Fontes em assets/fontes (OFL), lidas do disco: nada é buscado no Google na hora de gerar.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { CORES_CLARO, CORES_ESCURO, Simbolo } from '@/app/componentes/Simbolo';
import { type Citacao, dataDaFala } from '@/lib/dados';
import { URL_SITE, iniciais, urlFoto } from '@/lib/site';

export const TAMANHO_OG = { width: 1200, height: 630 };

// Cores fixas da identidade visual (as imagens não seguem o tema do visitante).
export const PAPEL = '#F6F5F1';
export const TINTA = '#13202E';
export const NOITE = '#15202B';

let cache: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 700; style: 'normal' }[]> | undefined;
export function fontes() {
  const ler = (arquivo: string) => readFile(join(process.cwd(), 'assets', 'fontes', arquivo));
  cache ??= Promise.all([
    ler('source-serif-4-latin-400-normal.woff').then((data) => ({ name: 'Serif', data, weight: 400 as const, style: 'normal' as const })),
    ler('source-serif-4-latin-700-normal.woff').then((data) => ({ name: 'Serif', data, weight: 700 as const, style: 'normal' as const })),
    ler('source-sans-3-latin-400-normal.woff').then((data) => ({ name: 'Sans', data, weight: 400 as const, style: 'normal' as const })),
    ler('source-sans-3-latin-600-normal.woff').then((data) => ({ name: 'Sans', data, weight: 600 as const, style: 'normal' as const })),
  ]);
  return cache;
}

// Foto oficial embutida na imagem; sem resposta em 4 s, a imagem sai com as iniciais.
export async function fotoEmbutida(url: string) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const tipo = r.headers.get('content-type') ?? '';
    if (!r.ok || !tipo.startsWith('image/')) return null;
    return `data:${tipo};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

// Faixa verde/azul do topo, igual à do site.
export function Faixa({ altura = 12 }: { altura?: number }) {
  return (
    <div style={{ display: 'flex', width: '100%', height: altura }}>
      <div style={{ flex: 1, background: CORES_CLARO.camara }} />
      <div style={{ flex: 1, background: CORES_CLARO.senado }} />
    </div>
  );
}

// Símbolo + nome. `escuro` usa a versão para fundo escuro.
export function Marca({ altura, escuro = false, fundo }: { altura: number; escuro?: boolean; fundo?: string }) {
  const base = escuro ? CORES_ESCURO : CORES_CLARO;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: altura * 0.22 }}>
      <Simbolo cores={{ ...base, fundo: fundo ?? base.fundo }} altura={altura} />
      <div style={{ fontFamily: 'Serif', fontWeight: 700, fontSize: altura * 0.78, color: escuro ? '#F6F5F1' : TINTA, letterSpacing: -1 }}>
        Tribuna
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Cartão de uma citação, em qualquer tamanho: 1200×630 (prévia nas redes) e 1080×1080 (baixar).
// O trecho vai inteiro, nunca cortado: a letra diminui conforme o tamanho do trecho.

export const CACHE_IMAGEM = 'public, max-age=3600, s-maxage=86400';

// Calibrado no 1200×630 com o maior trecho permitido (TRECHO_MAX); no quadrado, 1,2× (conferido com 450 caracteres).
const letraNoCartao = (n: number) => (n <= 110 ? 60 : n <= 160 ? 53 : n <= 210 ? 47 : n <= 270 ? 42 : n <= 360 ? 36 : n <= 480 ? 31 : 26);

export async function imagemDaCitacao(c: Citacao, { width, height }: { width: number; height: number }, init: { headers?: Record<string, string> } = {}) {
  const [lista, foto] = await Promise.all([fontes(), fotoEmbutida(urlFoto(c.casa, c.parlamentarId))]);
  const quadrado = height >= width;
  const cor = c.casa === 'camara' ? CORES_CLARO.camara : CORES_CLARO.senado;
  const casa = c.casa === 'camara' ? 'Câmara dos Deputados' : 'Senado Federal';
  const endereco = `${URL_SITE.replace(/^https?:\/\//, '')}/citacao/${c.id}`;
  const letra = quadrado ? Math.min(72, Math.round(letraNoCartao(c.trecho.length) * 1.2)) : letraNoCartao(c.trecho.length);
  const lado = quadrado ? 120 : 104;

  const pessoa = (
    <div style={{ display: 'flex', ...(quadrado ? {} : { flex: 1, minWidth: 0 }), alignItems: 'center', gap: 24 }}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/og só aceita <img>
        <img src={foto} width={lado} height={lado} style={{ borderRadius: lado / 2, border: `5px solid ${cor}`, objectFit: 'cover', objectPosition: 'top' }} alt="" />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: lado, height: lado, borderRadius: lado / 2, background: cor, color: '#fff', fontSize: lado * 0.38, fontWeight: 600 }}>
          {iniciais(c.parlamentar)}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: quadrado ? 40 : 36, fontWeight: 600 }}>{c.parlamentar}</div>
        <div style={{ fontSize: quadrado ? 28 : 25, opacity: 0.75 }}>{`${c.partido}-${c.uf} · ${casa}`}</div>
        <div style={{ fontSize: quadrado ? 28 : 25, opacity: 0.75 }}>{dataDaFala(c)}</div>
      </div>
    </div>
  );
  const assinatura = (
    <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, alignItems: quadrado ? 'flex-start' : 'flex-end', gap: 6 }}>
      <Marca altura={quadrado ? 56 : 60} fundo={PAPEL} />
      <div style={{ fontSize: quadrado ? 22 : 19, opacity: 0.7 }}>{endereco}</div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <div style={{ display: 'flex', width: '100%', height: 14, background: cor }} />
        <div style={{ display: 'flex', flex: 1, padding: quadrado ? '56px 72px 0 72px' : '36px 72px 0 72px' }}>
          <div style={{ display: 'flex', width: 8, background: cor, borderRadius: 4, marginRight: 36 }} />
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', fontFamily: 'Serif', fontSize: letra, lineHeight: 1.32 }}>
            “{c.trecho}”
          </div>
        </div>
        {quadrado ? (
          <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, gap: 28, padding: '36px 72px 52px 72px' }}>
            {pessoa}
            <div style={{ display: 'flex', borderTop: `2px solid ${TINTA}22`, paddingTop: 28 }}>{assinatura}</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexShrink: 0, alignItems: 'center', gap: 40, padding: '20px 72px 32px 72px' }}>
            {pessoa}
            {assinatura}
          </div>
        )}
      </div>
    ),
    { width, height, fonts: lista, headers: init.headers },
  );
}

// ---------------------------------------------------------------------------------------------
// Cartão do resultado de uma votação: 1200×630 (prévia) e 1080×1080 (baixar). Faixa na cor da Casa, Casa,
// data e turno, projeto, apelido ou resumo curto (nunca a ementa cortada), resultado, placar com números e
// a linha do quórum, e o endereço. Cores dos votos fixas (as do tema claro do site).

export type ImagemResultado = {
  casa: 'camara' | 'senado';
  quando: string; // "10/12/2026 · 1º turno"
  projeto: string; // "PEC 26/2026"
  subtitulo: string | null; // apelido ou resumo curto
  titulo: string; // "Câmara aprova a PEC 26/2026 em 1º turno"
  aprovada: boolean | null;
  placar: { sim: number; nao: number; abstencao: number; outros: number; ausentes: number } | null; // null: simbólica
  quorum: number | null;
  caminho: string;
};

const VOTO_IMG = { sim: '#257de0', nao: '#ec4647', abs: '#5f6b78', outro: '#959fab', ausente: '#dbe0e5' };

export async function imagemDoResultado(r: ImagemResultado, { width, height }: { width: number; height: number }, init: { headers?: Record<string, string> } = {}) {
  const lista = await fontes();
  const quadrado = height >= width;
  const cor = r.casa === 'camara' ? CORES_CLARO.camara : CORES_CLARO.senado;
  const casa = r.casa === 'camara' ? 'Câmara dos Deputados' : 'Senado Federal';
  const endereco = `${URL_SITE.replace(/^https?:\/\//, '')}${r.caminho}`;
  const corResultado = r.aprovada ? '#1f7a3d' : r.aprovada === false ? '#b3261e' : TINTA;
  const fmt = (n: number) => n.toLocaleString('pt-BR');
  const letraTitulo = r.titulo.length <= 50 ? (quadrado ? 76 : 64) : r.titulo.length <= 90 ? (quadrado ? 62 : 52) : (quadrado ? 50 : 42);

  const p = r.placar;
  const partes = p ? [
    { n: p.sim, cor: VOTO_IMG.sim }, { n: p.abstencao, cor: VOTO_IMG.abs }, { n: p.outros, cor: VOTO_IMG.outro },
    { n: p.ausentes, cor: VOTO_IMG.ausente }, { n: p.nao, cor: VOTO_IMG.nao },
  ].filter((x) => x.n > 0) : [];
  const total = partes.reduce((s, x) => s + x.n, 0);
  const quorumPct = p && r.quorum && total && r.quorum <= total ? (r.quorum / total) * 100 : null;

  const placar = p ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', position: 'relative', width: '100%', height: quadrado ? 40 : 34 }}>
        <div style={{ display: 'flex', width: '100%', height: '100%', gap: 4 }}>
          {partes.map((x, i) => (
            <div key={i} style={{ display: 'flex', flexGrow: x.n, flexBasis: 0, background: x.cor,
              borderRadius: `${i === 0 ? 8 : 0}px ${i === partes.length - 1 ? 8 : 0}px ${i === partes.length - 1 ? 8 : 0}px ${i === 0 ? 8 : 0}px` }} />
          ))}
        </div>
        {quorumPct != null && (
          <div style={{ display: 'flex', position: 'absolute', top: -8, bottom: -8, left: `${quorumPct}%`, width: 4, marginLeft: -2, background: TINTA }} />
        )}
      </div>
      <div style={{ display: 'flex', gap: 28, fontSize: quadrado ? 34 : 30, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', width: 20, height: 20, borderRadius: 10, background: VOTO_IMG.sim }} />
          <span>Sim</span><span style={{ fontWeight: 600 }}>{fmt(p.sim)}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', width: 20, height: 20, borderRadius: 10, background: VOTO_IMG.nao }} />
          <span>Não</span><span style={{ fontWeight: 600 }}>{fmt(p.nao)}</span>
        </div>
        {r.quorum ? <div style={{ display: 'flex', opacity: 0.7, fontSize: quadrado ? 26 : 24 }}>{`quórum ${fmt(r.quorum)}`}</div> : null}
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', fontSize: quadrado ? 30 : 28, opacity: 0.75 }}>Votação simbólica, sem registro individual</div>
  );

  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPEL, color: TINTA, fontFamily: 'Sans' }}>
        <div style={{ display: 'flex', width: '100%', height: 14, background: cor }} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: quadrado ? '60px 72px 0 72px' : '40px 72px 0 72px', gap: quadrado ? 26 : 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: quadrado ? 30 : 27 }}>
            <div style={{ display: 'flex', background: cor, color: '#fff', borderRadius: 999, padding: '4px 18px', fontWeight: 600 }}>{casa}</div>
            <div style={{ display: 'flex', opacity: 0.75 }}>{r.quando}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: quadrado ? 34 : 30, fontWeight: 600 }}>{r.projeto}</div>
            {r.subtitulo && <div style={{ display: 'flex', fontSize: quadrado ? 30 : 26, opacity: 0.8 }}>{r.subtitulo}</div>}
          </div>
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', fontFamily: 'Serif', fontWeight: 700, fontSize: letraTitulo, lineHeight: 1.15, color: corResultado }}>
            {r.titulo}
          </div>
          {placar}
        </div>
        <div style={{ display: 'flex', flexShrink: 0, alignItems: 'center', justifyContent: 'space-between', gap: 24,
          padding: quadrado ? '40px 72px 52px 72px' : '22px 72px 30px 72px' }}>
          <Marca altura={quadrado ? 56 : 52} fundo={PAPEL} />
          <div style={{ display: 'flex', fontSize: quadrado ? 22 : 19, opacity: 0.7 }}>{endereco}</div>
        </div>
      </div>
    ),
    { width, height, fonts: lista, headers: init.headers },
  );
}
