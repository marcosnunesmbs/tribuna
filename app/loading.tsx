// Feed: faixa de novidades (rodinhas) e citações.
import { Bloco, Carregando, ListaEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando citações…">
      <div className="-mx-4 flex gap-3 overflow-hidden px-4 pt-1 pb-1">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex w-18 shrink-0 flex-col items-center gap-1 p-1">
            <Bloco className="size-16 rounded-full" />
            <Bloco className="h-3 w-12" />
          </div>
        ))}
      </div>
      <ListaEsqueleto />
    </Carregando>
  );
}
