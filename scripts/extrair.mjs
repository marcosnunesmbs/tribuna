// Funções puras do importador. A escolha do trecho é provisória (palavras-chave);
// a IA entra no lugar dela depois, mantendo a mesma garantia: trecho literal.

export const normalizar = (s) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const contem = (textoNormalizado, palavra) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escapar(normalizar(palavra))}(?![\\p{L}\\p{N}])`, 'u')
    .test(textoNormalizado);

export function classificar(texto, temas) {
  const n = normalizar(texto);
  return temas
    .filter((t) => t.ativo && t.palavrasChave.some((p) => contem(n, p)))
    .map((t) => t.slug);
}

// Remove o cabeçalho taquigráfico: "A SRA. FULANA (PT - DF. ...) - "
export function semCabecalho(t) {
  return t.replace(/^\s*(?:O SR\.|A SRA\.)[\s\S]{0,300}?\)\s*[-–—]\s*/, '');
}

export function frases(paragrafo) {
  const abreviacoes = /(?:\b(?:Sr|Sra|Srs|Sras|Dr|Dra|art|arts|inc|Prof|Profa|V\.Exa|Exa|n)\.)$/i;
  const saida = [];
  let inicio = 0;
  for (const m of paragrafo.matchAll(/[.!?]+(?=\s|$)/g)) {
    const fim = m.index + m[0].length;
    if (abreviacoes.test(paragrafo.slice(inicio, fim))) continue;
    saida.push(paragrafo.slice(inicio, fim).trim());
    inicio = fim;
  }
  return saida.filter(Boolean);
}

const PROCEDIMENTAL = /^(sr\.|sra\.|presidente|obrigad|muito obrigad|boa (tarde|noite)|bom dia|questão de ordem)/i;

export function escolherTrecho(transcricao, temas, { min = 80, max = 280 } = {}) {
  let melhor = null;
  for (const paragrafo of semCabecalho(transcricao).split(/\n+/)) {
    for (const frase of frases(paragrafo)) {
      if (frase.length < min || frase.length > max || PROCEDIMENTAL.test(frase)) continue;
      const achados = classificar(frase, temas);
      if (!achados.length) continue;
      if (!melhor || achados.length > melhor.temas.length) {
        melhor = { trecho: frase, contexto: paragrafo.trim(), temas: achados };
      }
    }
  }
  // Trava: só sai daqui o que existe palavra por palavra na transcrição.
  return melhor && transcricao.includes(melhor.trecho) ? melhor : null;
}

// Sessão do plenário em que o discurso aconteceu (a API não informa no discurso).
export function acharSessao(dataHora, eventos) {
  return eventos.find(
    (e) =>
      e.orgaos?.some((o) => o.sigla === 'PLEN') &&
      e.dataHoraInicio <= dataHora &&
      (!e.dataHoraFim || dataHora <= e.dataHoraFim),
  ) ?? null;
}
