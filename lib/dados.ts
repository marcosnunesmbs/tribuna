// Única porta de acesso aos dados. Hoje lê JSON; quando entrar o painel,
// troca-se este arquivo por MySQL sem mexer nas telas.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type Citacao = {
  id: string;
  parlamentarId: string;
  parlamentar: string;
  partido: string;
  uf: string;
  casa: 'camara' | 'senado';
  data: string;
  tipoDiscurso: string;
  temas: string[];
  trecho: string;
  contexto: string;
  linkTranscricao: string | null;
  linkSessao: string | null;
  linkVideo: string | null;
};

export type Tema = { slug: string; nome: string; tipo: 'tema' | 'projeto'; ativo: boolean };

const ler = async <T,>(arquivo: string): Promise<T> =>
  JSON.parse(await readFile(path.join(process.cwd(), 'data', arquivo), 'utf8'));

export async function carregar() {
  let exemplo = false;
  let citacoes: Citacao[];
  try {
    citacoes = await ler<Citacao[]>('citacoes.json');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    exemplo = true;
    citacoes = await ler<Citacao[]>('citacoes.exemplo.json');
  }
  citacoes.sort((a, b) => b.data.localeCompare(a.data));
  const temas = await ler<Tema[]>('temas.json');
  return { citacoes, temas, exemplo };
}

export const nomeCasa = (c: Citacao['casa']) => (c === 'camara' ? 'Câmara' : 'Senado');
export const formatarData = (d: string) => d.slice(0, 10).split('-').reverse().join('/');
