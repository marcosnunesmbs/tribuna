'use client';
// Reset geral do banco: abre uma janela que lista o que será apagado e só libera o botão
// depois que o admin digita a frase de confirmação (a ação confere a frase de novo).
import { useRef, useState } from 'react';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { FRASE_RESET } from '@/lib/reset';
import { resetarTudo } from '../acoes';

type Contagem = { tabela: string; rotulo: string; n: number };

export function ResetGeral({ contagem }: { contagem: Contagem[] }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [frase, setFrase] = useState('');
  const total = contagem.reduce((s, c) => s + c.n, 0);
  const confere = frase.trim() === FRASE_RESET;

  return (
    <>
      <button type="button" className="btn btn-error btn-outline" onClick={() => { setFrase(''); janela.current?.showModal(); }}>
        Apagar todos os dados…
      </button>

      <dialog ref={janela} className="modal" aria-labelledby="reset-titulo">
        <div className="modal-box flex flex-col gap-4">
          <h2 id="reset-titulo" className="text-lg font-bold">Apagar falas, citações e histórico?</h2>
          <div role="alert" className="alert alert-error alert-soft">
            Não dá para desfazer. Citações publicadas somem do site na hora.
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Será apagado ({total.toLocaleString('pt-BR')} registros):</p>
            <ul className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
              {contagem.map((c) => (
                <li key={c.tabela} className="contents">
                  <span>{c.rotulo}</span>
                  <span className="text-right tabular-nums">{c.n.toLocaleString('pt-BR')}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-base-content/70">
            Ficam: parlamentares, temas, as configurações do site, a configuração do robô e os preços manuais
            da IA. Na próxima execução, o robô coleta e analisa tudo de novo.
          </p>
          <form action={resetarTudo} className="flex flex-col gap-3">
            <label htmlFor="reset-frase" className="text-sm">
              Para confirmar, digite <strong className="font-mono">{FRASE_RESET}</strong>
            </label>
            <input id="reset-frase" name="confirmacao" value={frase} onChange={(e) => setFrase(e.target.value)}
              autoComplete="off" spellCheck={false} className="input w-full font-mono" />
            <div className="modal-action mt-0">
              <button type="button" className="btn btn-ghost" onClick={() => janela.current?.close()}>Cancelar</button>
              <BotaoEnviar className="btn btn-error" disabled={!confere}>Apagar tudo</BotaoEnviar>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop"><button>Fechar</button></form>
      </dialog>
    </>
  );
}
