import { BadgesEsqueleto, Bloco, Carregando, ResultadoEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando projeto…" className="flex flex-col gap-6">
      <div className="-mx-4 -mt-4 border-b border-base-300">
        <Bloco className="h-20 w-full rounded-none sm:h-24" />
        <div className="flex flex-col gap-2 px-4 py-4">
          <Bloco className="h-4 w-24" />
          <Bloco className="h-9 w-56" />
          <Bloco className="h-4 w-72" />
          <BadgesEsqueleto n={2} />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Bloco className="h-3 w-28" />
        <Bloco className="h-4 w-full" />
        <Bloco className="h-4 w-5/6" />
      </div>
      <ResultadoEsqueleto />
    </Carregando>
  );
}
