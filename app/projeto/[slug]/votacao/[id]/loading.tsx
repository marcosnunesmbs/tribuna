import { Bloco, Carregando, ExploradorEsqueleto, PlacarEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando votação…" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Bloco className="h-4 w-40" />
        <Bloco className="h-4 w-36" />
        <Bloco className="h-8 w-72" />
        <Bloco className="h-4 w-full" />
        <Bloco className="h-4 w-2/3" />
      </div>
      <PlacarEsqueleto />
      <ExploradorEsqueleto />
    </Carregando>
  );
}
