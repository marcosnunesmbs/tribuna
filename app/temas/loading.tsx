import { Bloco, Carregando } from '@/app/componentes/Esqueletos';

// Nuvem: blocos de tamanhos variados, como os 4 tamanhos de nome.
const NUVEM = ['h-7 w-32', 'h-5 w-20', 'h-9 w-40', 'h-5 w-24', 'h-6 w-28', 'h-5 w-16', 'h-7 w-36', 'h-5 w-24', 'h-6 w-20', 'h-9 w-32', 'h-5 w-28', 'h-6 w-24'];

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando temas…">
      <Bloco className="h-8 w-28" />
      <Bloco className="h-4 w-80 max-w-full" />
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 rounded-box border border-base-300 bg-base-100 p-5">
        {NUVEM.map((c, i) => <Bloco key={i} className={c} />)}
      </div>
    </Carregando>
  );
}
