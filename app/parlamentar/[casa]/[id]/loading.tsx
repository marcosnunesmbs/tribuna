// Perfil: capa (cinza: a cor da Casa só vem com os dados), foto, nome, números e abas.
import { Bloco, Carregando, ListaEsqueleto } from '@/app/componentes/Esqueletos';

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando perfil…">
      <div className="-mx-4 -mt-4">
        <Bloco className="h-28 rounded-none sm:h-36" />
        <div className="flex items-end justify-between gap-3 px-4">
          <div className="-mt-12 rounded-full bg-base-100 p-1 sm:-mt-14">
            <Bloco className="size-24 rounded-full" />
          </div>
          <Bloco className="mt-3 h-8 w-40 rounded-full" />
        </div>
        <div className="flex flex-col gap-2 px-4 pt-3">
          <Bloco className="h-9 w-64" />
          <Bloco className="h-5 w-40" />
          <Bloco className="h-4 w-full max-w-md" />
          <Bloco className="h-4 w-56" />
        </div>
        <div className="mt-3 flex gap-4 border-b border-base-300 px-4 pb-3">
          {['w-14', 'w-24', 'w-20', 'w-28'].map((w, i) => <Bloco key={i} className={`h-5 ${w}`} />)}
        </div>
      </div>
      <div className="-mt-4"><ListaEsqueleto borda={false} /></div>
    </Carregando>
  );
}
