import { logoDoPartido } from '@/lib/partidos';
import { Simbolo } from './Simbolo';

// Logo do partido num círculo, do acervo em public/partidos/. Sem logo cadastrada, o símbolo do Tribuna.
// Fundo branco nos dois temas: as logos são feitas para fundo claro.
export function LogoPartido({ sigla, tamanho = 40 }: { sigla: string; tamanho?: number }) {
  const logo = logoDoPartido(sigla);
  const estilo = { width: tamanho, height: tamanho };
  if (!logo) {
    return (
      <span style={estilo} title={`Logo do ${sigla} ainda não cadastrada`}
        className="inline-flex shrink-0 items-center justify-center rounded-full border border-base-300 bg-base-200">
        <Simbolo altura={Math.round(tamanho * 0.6)} />
      </span>
    );
  }
  return (
    <span style={estilo} className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-base-300 bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo local pequeno, SVG incluído */}
      <img src={logo} alt={`Logo do ${sigla}`} className="h-full w-full object-contain p-[12%]" loading="lazy" />
    </span>
  );
}
