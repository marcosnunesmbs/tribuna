import { Bloco, Carregando, ListaEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Buscando…">
      <Bloco className="h-8 w-32" />
      <div className="flex items-center gap-2 rounded-box border border-base-300 bg-base-100 p-3">
        <Bloco className="h-8 flex-1" />
        <Bloco className="h-8 w-20" />
        <Bloco className="h-8 w-20" />
      </div>
      <Bloco className="h-4 w-64" />
      <ListaEsqueleto />
    </Carregando>
  );
}
