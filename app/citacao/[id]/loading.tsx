import { Bloco, Carregando, ListaEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando citação…">
      <Bloco className="h-8 w-24" />
      <ListaEsqueleto n={1} />
      <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-6">
        <Bloco className="h-6 w-48" />
        {['w-full', 'w-full', 'w-11/12', 'w-full', 'w-3/4'].map((w, i) => <Bloco key={i} className={`h-4 ${w}`} />)}
        <Bloco className="mt-2 h-4 w-28" />
        <Bloco className="h-4 w-72" />
        <Bloco className="h-4 w-56" />
      </div>
    </Carregando>
  );
}
