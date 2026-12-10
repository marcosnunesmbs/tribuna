// Símbolo da Tribuna: púlpito cujo topo é um balão de fala com aspas, metade verde (Câmara) e metade
// azul (Senado), com microfone dourado. Desenho único, usado no site, no favicon e nas imagens de
// compartilhamento (next/og). Por isso só SVG simples: path, rect, transform; nada de clipPath/ids.

export type CoresSimbolo = {
  camara: string;
  senado: string;
  dourado: string;
  fundo: string; // aspas e o "V" do balão: a cor do que estiver atrás
};

// Paleta da identidade visual (docs: imagem de referência). No site, prefira CORES_TEMA.
export const CORES_CLARO: CoresSimbolo = { camara: '#0B6B3A', senado: '#0A3D7A', dourado: '#D9A72B', fundo: '#FFFFFF' };
export const CORES_ESCURO: CoresSimbolo = { camara: '#4CC38A', senado: '#8AB8F7', dourado: '#E5C04A', fundo: '#15202B' };
// Segue o tema daisyUI ativo (claro/escuro) sem JavaScript.
export const CORES_TEMA: CoresSimbolo = {
  camara: 'var(--color-primary)',
  senado: 'var(--color-secondary)',
  dourado: 'var(--color-accent)',
  fundo: 'var(--color-base-100)',
};

// Variável CSS só funciona como propriedade de estilo; cor fixa vai como atributo (o next/og prefere).
const preencher = (cor: string) => (cor.startsWith('var(') ? { style: { fill: cor } } : { fill: cor });
const contornar = (cor: string) => (cor.startsWith('var(') ? { style: { stroke: cor } } : { stroke: cor });

// Uma aspa de abertura com a bolinha centrada em (0,0); a de fechamento é a mesma girada 180°.
// Um contorno só (bolinha + cauda), senão aparece emenda entre as partes.
const ASPA = 'M3.8 -9.4C-0.8 -8.3 -3.4 -5 -3.4 0A3.4 3.4 0 0 0 3.4 0A3.4 3.4 0 0 0 0.4 -3.4C0.2 -4.9 1.6 -6.4 4.4 -7.3Z';

export const PROPORCAO_SIMBOLO = 64 / 84;

// Versão compacta (favicon): só o balão com aspas e a ponta, quase quadrado, legível a 16 px.
export function SimboloCompacto({ cores = CORES_TEMA, lado = 32 }: { cores?: CoresSimbolo; lado?: number }) {
  const { camara, senado, fundo } = cores;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="2 12 60 48" width={lado} height={Math.round((lado * 48) / 60)} aria-hidden>
      <path d="M32 14H10Q3 14 3 21V41Q3 48 10 48H24L32 58Z" {...preencher(camara)} />
      <path d="M32 14H54Q61 14 61 21V41Q61 48 54 48H40L32 58Z" {...preencher(senado)} />
      <path d={ASPA} transform="translate(13 34) scale(1.35)" {...preencher(fundo)} />
      <path d={ASPA} transform="translate(23.5 34) scale(1.35)" {...preencher(fundo)} />
      <path d={ASPA} transform="translate(40.5 27) scale(1.35) rotate(180)" {...preencher(fundo)} />
      <path d={ASPA} transform="translate(51 27) scale(1.35) rotate(180)" {...preencher(fundo)} />
    </svg>
  );
}

export function Simbolo({ cores = CORES_TEMA, altura = 40, titulo }: { cores?: CoresSimbolo; altura?: number; titulo?: string }) {
  const { camara, senado, dourado, fundo } = cores;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 84"
      width={Math.round(altura * PROPORCAO_SIMBOLO)}
      height={altura}
      role={titulo ? 'img' : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
    >
      {/* microfone */}
      <path d="M29.5 16C29.5 10.5 31 7.4 35 5.6" fill="none" strokeWidth={2.6} strokeLinecap="round" {...contornar(dourado)} />
      <path d="M35.2 5.4L40.2 2.6" fill="none" strokeWidth={5} strokeLinecap="round" {...contornar(dourado)} />
      {/* balão de fala */}
      <path d="M32 16H10Q4 16 4 22V37Q4 43 10 43H32Z" {...preencher(camara)} />
      <path d="M32 16H54Q60 16 60 22V37Q60 43 54 43H32Z" {...preencher(senado)} />
      {/* púlpito */}
      <path d="M18.5 43H32V70H21.75Z" {...preencher(camara)} />
      <path d="M32 43H45.5L42.25 70H32Z" {...preencher(senado)} />
      {/* ponta do balão */}
      <path d="M18.5 43L32 53L45.5 43" fill="none" strokeWidth={2.4} strokeLinejoin="miter" {...contornar(fundo)} />
      {/* degraus */}
      <path d="M14.5 72H32V76H13.5V73Q13.5 72 14.5 72Z" {...preencher(camara)} />
      <path d="M32 72H49.5Q50.5 72 50.5 73V76H32Z" {...preencher(senado)} />
      <path d="M9 78H32V82H8V79Q8 78 9 78Z" {...preencher(camara)} />
      <path d="M32 78H55Q56 78 56 79V82H32Z" {...preencher(senado)} />
      {/* aspas */}
      <path d={ASPA} transform="translate(13.5 32.5)" {...preencher(fundo)} />
      <path d={ASPA} transform="translate(21.5 32.5)" {...preencher(fundo)} />
      <path d={ASPA} transform="translate(42.5 26.5) rotate(180)" {...preencher(fundo)} />
      <path d={ASPA} transform="translate(50.5 26.5) rotate(180)" {...preencher(fundo)} />
    </svg>
  );
}
