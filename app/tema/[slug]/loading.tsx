import { BadgesEsqueleto, Bloco, Carregando, ListaEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando tema…">
      <div className="flex flex-col gap-2 rounded-box border border-base-300 bg-base-100 p-6">
        <Bloco className="h-4 w-20" />
        <Bloco className="h-9 w-60" />
        <Bloco className="h-4 w-full" />
        <Bloco className="h-4 w-72" />
      </div>
      <BadgesEsqueleto />
      <ListaEsqueleto />
    </Carregando>
  );
}
