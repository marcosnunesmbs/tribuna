import Link from 'next/link';
import { exigirAdmin } from '@/lib/admin';
import { Tema, carregarTemas } from '@/lib/dados';
import { BotaoEnviar } from '../../componentes/BotaoEnviar';
import { gravarTema, trocarTema } from '../acoes';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Promise<{ editar?: string; novo?: string; erro?: string }> };

const ERROS: Record<string, string> = {
  nome: 'Informe o nome.',
  slug: 'O identificador ficou vazio. Use letras ou números.',
  palavras: 'Informe ao menos uma palavra-chave.',
  duplicado: 'Já existe um tema com esse identificador.',
};

const Campo = ({ rotulo, dica, children }: { rotulo: string; dica?: string; children: React.ReactNode }) => (
  <label className="fieldset py-0">
    <span className="fieldset-legend">{rotulo}</span>
    {children}
    {dica && <span className="label whitespace-normal">{dica}</span>}
  </label>
);

function Formulario({ tema, erro }: { tema?: Tema; erro?: string }) {
  return (
    <form action={gravarTema} className="card border border-base-300 bg-base-100">
      <div className="card-body gap-3">
        <h2 className="card-title font-serif">{tema ? `Editar “${tema.nome}”` : 'Novo tema'}</h2>
        {erro && <div role="alert" className="alert alert-error alert-soft py-2">{ERROS[erro] ?? 'Não foi possível salvar.'}</div>}
        {tema && <input type="hidden" name="original" value={tema.slug} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome">
            <input name="nome" defaultValue={tema?.nome} required className="input w-full" />
          </Campo>
          <Campo rotulo="Tipo">
            <select name="tipo" defaultValue={tema?.tipo ?? 'tema'} className="select w-full">
              <option value="tema">Tema</option>
              <option value="projeto">Projeto de lei</option>
            </select>
          </Campo>
        </div>
        {tema ? (
          <p className="text-sm text-base-content/70">
            Identificador: <code className="badge badge-ghost">{tema.slug}</code> (não muda, as citações apontam para ele)
          </p>
        ) : (
          <Campo rotulo="Identificador (opcional)">
            <input name="slug" placeholder="gerado a partir do nome" pattern="[a-z0-9\-]*" className="input w-full" />
          </Campo>
        )}
        <Campo rotulo="Palavras-chave" dica="Uma por linha ou separadas por vírgula. Para projeto de lei, inclua o número (ex.: PL 1234/2026) e os apelidos.">
          <textarea name="palavrasChave" rows={4} defaultValue={tema?.palavrasChave.join('\n')} required className="textarea w-full" />
        </Campo>
        <Campo rotulo="Descrição para a IA (opcional)">
          <textarea name="descricao" rows={2} defaultValue={tema?.descricao} className="textarea w-full" />
        </Campo>
        <fieldset className="fieldset rounded-box border border-base-300 p-4">
          <legend className="fieldset-legend">Só para projeto de lei</legend>
          <Campo rotulo="Ementa">
            <textarea name="ementa" rows={2} defaultValue={tema?.ementa} className="textarea w-full" />
          </Campo>
          <Campo rotulo="Link oficial">
            <input name="link" type="url" defaultValue={tema?.link} placeholder="https://www.camara.leg.br/..." className="input w-full" />
          </Campo>
        </fieldset>
        <div className="card-actions">
          <BotaoEnviar className="btn btn-primary">Salvar</BotaoEnviar>
          <Link href="/admin/temas" className="btn btn-ghost">Cancelar</Link>
        </div>
      </div>
    </form>
  );
}

export default async function Temas({ searchParams }: Props) {
  await exigirAdmin();
  const sp = await searchParams;
  const temas = await carregarTemas();
  const editando = sp.editar ? temas.find((t) => t.slug === sp.editar) : undefined;
  const ativos = temas.filter((t) => t.ativo).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold">Temas</h1>
          <p className="text-sm text-base-content/70">
            {ativos} ativos de {temas.length}. Desativar não apaga as citações já publicadas.
          </p>
        </div>
        {!(editando || sp.novo) && <Link href="/admin/temas?novo=1" className="btn btn-primary btn-sm">+ Novo tema</Link>}
      </div>
      {(editando || sp.novo) && <Formulario tema={editando} erro={sp.erro} />}
      <div className="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table className="table">
          <thead>
            <tr><th>Nome</th><th>Tipo</th><th className="hidden sm:table-cell">Palavras-chave</th><th></th></tr>
          </thead>
          <tbody>
            {temas.map((t) => (
              <tr key={t.slug} className={t.ativo ? '' : 'opacity-60'}>
                <td className="font-medium">
                  {t.nome}
                  {!t.ativo && <span className="badge badge-ghost badge-sm ml-2">inativo</span>}
                </td>
                <td>{t.tipo === 'projeto' ? 'Projeto' : 'Tema'}</td>
                <td className="hidden max-w-xs truncate text-sm text-base-content/70 sm:table-cell" title={t.palavrasChave.join(', ')}>
                  {t.palavrasChave.join(', ')}
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Link href={`/admin/temas?editar=${encodeURIComponent(t.slug)}`} className="btn btn-ghost btn-xs">Editar</Link>
                    <form action={trocarTema}>
                      <input type="hidden" name="slug" value={t.slug} />
                      <BotaoEnviar className={`btn btn-xs ${t.ativo ? 'btn-ghost text-error' : 'btn-outline'}`}>
                        {t.ativo ? 'Desativar' : 'Reativar'}
                      </BotaoEnviar>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
