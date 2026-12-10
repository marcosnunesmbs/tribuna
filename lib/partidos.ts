// Acervo de logos dos partidos: arquivos em `public/partidos/`, um por partido, com o nome da sigla
// em minúsculas e sem acento (o mesmo segmento de `/partido/{sigla}`): `pt.svg`, `psol.png`, `uniao.svg`.
// Formatos aceitos: svg, png e webp. Sem arquivo, o site mostra o símbolo do Tribuna no lugar.
// A Câmara e o Senado não fornecem logos utilizáveis (a Câmara tem GIFs de 57x47, metade com 404).
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { slugificar } from './site';

const PASTA = path.join(process.cwd(), 'public', 'partidos');
const FORMATOS = ['svg', 'png', 'webp'];

// Em produção, lido uma vez por processo (novos arquivos entram no próximo deploy); em desenvolvimento,
// a cada pedido, para a logo aparecer assim que o arquivo é salvo.
let acervo: Map<string, string> | null = null;
function lerAcervo() {
  if (acervo && process.env.NODE_ENV === 'production') return acervo;
  acervo = new Map();
  try {
    for (const arquivo of readdirSync(PASTA)) {
      const [nome, ext] = [arquivo.replace(/\.[^.]+$/, ''), arquivo.split('.').pop()?.toLowerCase() ?? ''];
      if (FORMATOS.includes(ext)) acervo.set(nome, `/partidos/${arquivo}`);
    }
  } catch {
    // Sem a pasta: nenhum partido tem logo.
  }
  return acervo;
}

/** Endereço da logo do partido no acervo, ou null quando ainda não foi cadastrada. */
export function logoDoPartido(sigla: string) {
  return lerAcervo().get(slugificar(sigla)) ?? null;
}
