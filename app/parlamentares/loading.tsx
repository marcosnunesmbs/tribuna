import { Bloco, Carregando } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando parlamentares…">
      <Bloco className="h-8 w-48" />
      <div className="flex flex-wrap items-end gap-2">
        {['w-36', 'w-36', 'w-48', 'w-16'].map((w, i) => <Bloco key={i} className={`h-8 ${w}`} />)}
      </div>
      <Bloco className="h-4 w-64" />
      <ul className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="flex items-center gap-3 rounded-box border border-base-300 bg-base-100 p-3">
            <Bloco className="size-14 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Bloco className="h-4 w-3/4" />
              <Bloco className="h-3.5 w-1/2" />
              <Bloco className="h-3.5 w-1/3" />
            </div>
          </li>
        ))}
      </ul>
    </Carregando>
  );
}
