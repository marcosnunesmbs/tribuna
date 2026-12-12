import { Bloco, Carregando } from '@/app/componentes/Esqueletos';

// Mesma forma do CartaoProjeto: Casa e data, nome, situação e a barra compacta.
const LARGURAS = ['w-48', 'w-64', 'w-40'];

export default function Carregar() {
  return (
    <Carregando rotulo="Carregando projetos…">
      <Bloco className="h-8 w-36" />
      <div className="flex gap-4"><Bloco className="h-8 w-28" /><Bloco className="h-8 w-20" /><Bloco className="h-8 w-16" /></div>
      <div className="flex gap-2"><Bloco className="h-8 w-36" /><Bloco className="h-8 w-28" /><Bloco className="h-8 w-20" /></div>
      <div className="-mx-4 border-t border-base-300">
        {LARGURAS.map((w) => (
          <div key={w} className="flex flex-col gap-2 border-b border-base-300 px-4 py-4">
            <Bloco className="h-4 w-36" />
            <Bloco className={`h-6 ${w}`} />
            <Bloco className="h-4 w-56" />
            <Bloco className="h-2.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    </Carregando>
  );
}
