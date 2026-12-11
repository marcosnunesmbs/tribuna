import { Bloco, Carregando } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando partidos…">
      <Bloco className="h-8 w-36" />
      <Bloco className="h-4 w-56" />
      <ul className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="flex flex-col items-center gap-2 p-2">
            <Bloco className="size-18 rounded-full" />
            <Bloco className="h-4 w-12" />
          </li>
        ))}
      </ul>
    </Carregando>
  );
}
