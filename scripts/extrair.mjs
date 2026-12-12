// Funções puras do importador e da seleção. Vale para palavras-chave e para a IA a mesma
// garantia: o trecho existe palavra por palavra na transcrição oficial, ou não vira citação.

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
  const abreviacoes = /(?:\b(?:Sr|Sra|Srs|Sras|Dr|Dra|art|arts|inc|Prof|Profa|V\.Exa|Exa|Exas|n)\.)$/i;
  // Inicial maiúscula solta ("V. Exa.", como escreve o Senado). Sem /i: "país." não é inicial.
  const inicial = /(?:^|\s)[A-Z]\.$/;
  const saida = [];
  let inicio = 0;
  for (const m of paragrafo.matchAll(/[.!?]+(?=\s|$)/g)) {
    const fim = m.index + m[0].length;
    const ate = paragrafo.slice(inicio, fim);
    if (abreviacoes.test(ate) || inicial.test(ate)) continue;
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

// Links das notas taquigráficas na página de resultados da busca de discursos da Câmara.
// Cada link traz a hora da fala (dtHorarioQuarto), que bate com o dataHoraInicio da API.
export function linksNotasTaquigraficas(html) {
  const BASE = 'https://www.camara.leg.br/internet/sitaqweb/';
  return [...html.matchAll(/href="(TextoHTML\.asp\?[^"]+)"/g)].map((m) => {
    // O HTML quebra o link em várias linhas; junta os parâmetros de volta.
    const consulta = m[1].replace(/&amp;/g, '&').split('&').map((p) => p.trim()).filter(Boolean).join('&');
    const params = new URLSearchParams(consulta.replace(/^TextoHTML\.asp\?/, ''));
    return { hora: params.get('dtHorarioQuarto') ?? '', apelido: params.get('txApelido') ?? '', url: BASE + 'TextoHTML.asp?' + params };
  });
}

// Hora em que a transmissão começou de fato, na página do vídeo do YouTube.
export function inicioTransmissao(htmlYoutube) {
  return htmlYoutube.match(/"startTimestamp":"([^"]+)"/)?.[1] ?? null;
}

// Segundos da transmissão ao vivo que não estão no vídeo gravado (queda de sinal, cortes).
// Com falha, a posição calculada pela hora fica adiantada depois do corte, sem saber onde ele está.
export function faltaNoVideo(htmlYoutube) {
  const inicio = Date.parse(htmlYoutube.match(/"startTimestamp":"([^"]+)"/)?.[1] ?? '');
  const fim = Date.parse(htmlYoutube.match(/"endTimestamp":"([^"]+)"/)?.[1] ?? '');
  const duracao = Number(htmlYoutube.match(/"lengthSeconds":"(\d+)"/)?.[1]);
  if ([inicio, fim, duracao].some(Number.isNaN)) return null;
  return Math.max(0, Math.round((fim - inicio) / 1000) - duracao);
}

// Segundo do vídeo em que a fala começa. A API dá a hora da fala em Brasília, arredondada para o
// minuto (texto "2026-12-04T12:32"), e recua 30 s; o trecho oficial dá o instante exato (número,
// em ms), e recua só 3 s. O YouTube dá o início em UTC.
export function segundoNoVideo(dataHoraFala, inicioIso) {
  if (!inicioIso) return null;
  const exato = typeof dataHoraFala === 'number';
  const fala = exato ? dataHoraFala : Date.parse(`${dataHoraFala.slice(0, 16)}:00-03:00`);
  const inicio = Date.parse(inicioIso);
  if (Number.isNaN(fala) || Number.isNaN(inicio)) return null;
  const s = Math.round((fala - inicio) / 1000) - (exato ? 3 : 30);
  // A hora da API vem arredondada para o minuto: uma fala no mesmo minuto do início
  // pode cair "antes" dele. Fora disso (antes da transmissão ou 16 h depois), não arrisca.
  return s >= -90 && s <= 16 * 3600 ? Math.max(0, s) : null;
}

// Vídeos de cada fala na página da sessão (camara.leg.br/evento-legislativo/{id}). A Câmara corta
// a gravação por orador; o link abre o vídeo só daquela fala. `t` é o início exato, em ms.
export function trechosDaSessao(html) {
  return [...html.matchAll(/<a id="link-trecho-video" href="([^"]+)"[^>]*?titulo="([^"]*)"/g)]
    .map((m) => {
      const url = m[1].replace(/&#x3D;/g, '=').replace(/&amp;/g, '&').replace(/&trechosOrador=.*$/, '');
      return { orador: m[2].trim(), inicio: Number(new URL(url).searchParams.get('t')), url };
    })
    .filter((t) => t.inicio > 0);
}

const nomeComparavel = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

// Trecho do orador mais próximo da hora da API (que vem uns 2 min antes e sem segundos).
// Mais de 10 min de diferença: não é a mesma fala.
export function acharTrecho(trechos, nome, dataHoraFala) {
  const fala = Date.parse(`${dataHoraFala.slice(0, 16)}:00-03:00`);
  const alvo = nomeComparavel(nome);
  let melhor = null;
  for (const t of trechos) {
    const distancia = Math.abs(t.inicio - fala);
    if (nomeComparavel(t.orador) === alvo && distancia <= 10 * 60_000 && (!melhor || distancia < melhor.distancia)) {
      melhor = { ...t, distancia };
    }
  }
  return melhor && { url: melhor.url, inicio: melhor.inicio };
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

// "2026-12-04T12:32" -> "2026-12-04 12:32:00"
export const paraDatetime = (d) => {
  const [dia, hora = '00:00'] = d.split('T');
  return `${dia} ${hora.length === 5 ? `${hora}:00` : hora.slice(0, 8)}`;
};

// Id da citação (vai na URL) a partir do código oficial da fala.
// CD-160575-202612041232 -> c160575-202612041232; SF-512345 -> s512345.
export function idCitacao(codigoOficial) {
  const camara = codigoOficial.match(/^CD-(\d+)-(\d+)$/);
  if (camara) return `c${camara[1]}-${camara[2]}`;
  const senado = codigoOficial.match(/^SF-(\d+)$/);
  if (senado) return `s${senado[1]}`;
  throw new Error(`Código oficial desconhecido: ${codigoOficial}`);
}

// ---------- IA ----------

export const TRECHO_MIN = 60;
export const TRECHO_MAX = 450;

// Formato da resposta pedida à IA (JSON Schema; o Gemini usa a versão dele, em ia.mjs).
export const ESQUEMA_RESPOSTA = {
  type: 'object',
  properties: {
    relevante: { type: 'boolean', description: 'false se nenhum trecho servir' },
    trecho: { type: 'string', description: 'cópia exata de 1 a 3 frases seguidas da fala; vazio se relevante=false' },
    temas: { type: 'array', items: { type: 'string' }, description: 'slugs da lista de temas' },
    projetos: { type: 'array', items: { type: 'string' }, description: 'identificadores da lista de projetos de que o trecho trata' },
    motivo: { type: 'string', description: 'por que este trecho, em até 200 caracteres' },
  },
  required: ['relevante', 'trecho', 'temas', 'projetos', 'motivo'],
  additionalProperties: false,
};

const LIMITE_FALA = 60_000; // caracteres enviados à IA; falas maiores vão cortadas (só o envio)

const LIMITE_EMENTA_PROJETO = 400;

// Projeto acompanhado no prompt: identificador (slug), nome, apelido, resumo do Tribuna e ementa cortada.
function linhaProjeto(p) {
  const partes = [`- ${p.slug}: ${p.sigla} ${p.numero}/${p.ano}${p.apelido ? ` ("${p.apelido}")` : ''}`];
  if (p.resumo) partes.push(`  Resumo: ${p.resumo.slice(0, LIMITE_EMENTA_PROJETO)}`);
  if (p.ementa) partes.push(`  Ementa: ${p.ementa.length > LIMITE_EMENTA_PROJETO ? `${p.ementa.slice(0, LIMITE_EMENTA_PROJETO)}…` : p.ementa}`);
  return partes.join('\n');
}

export function montarPrompt(fala, temas, projetos = []) {
  const lista = temas
    .map((t) => {
      const partes = [`- ${t.slug}: ${t.nome}`];
      if (t.descricao) partes.push(`  Descrição: ${t.descricao}`);
      if (t.ementa) partes.push(`  Ementa: ${t.ementa}`);
      if (t.palavrasChave?.length) partes.push(`  Palavras-chave: ${t.palavrasChave.join(', ')}`);
      return partes.join('\n');
    })
    .join('\n');
  const texto = fala.transcricao.length > LIMITE_FALA ? fala.transcricao.slice(0, LIMITE_FALA) : fala.transcricao;
  return `Você seleciona citações para a Tribuna, um feed apartidário de falas de parlamentares brasileiros.
Cada citação é publicada com link para a transcrição oficial, depois de revisada por uma pessoa.

Leia a fala abaixo e escolha UM trecho que mostre a posição, proposta, crítica, denúncia ou compromisso
do parlamentar sobre um dos temas da lista.

Regras:
1. Copie o trecho EXATAMENTE como está na fala: mesmas palavras, acentos, pontuação e maiúsculas.
   Não corrija, não resuma, não junte partes separadas, não use reticências, não acrescente aspas.
2. De 1 a 3 frases seguidas, entre ${TRECHO_MIN} e ${TRECHO_MAX} caracteres, que se entendam sozinhas.
3. Evite trechos procedimentais: cumprimentos, agradecimentos, pedidos de tempo, questões de ordem,
   leitura de pauta ou de requerimento.
4. Em "temas", use só slugs da lista abaixo que o trecho trate de fato. Não crie temas.
5. Em "projetos", use só identificadores da lista de projetos de que o trecho trate de fato: o projeto citado pelo
   número, pelo apelido ou descrito sem ambiguidade ("essa PEC", "a reforma") quando a fala deixa claro qual é.
   Assunto apenas parecido não basta. Um trecho sobre um projeto da lista serve mesmo sem tema.
6. Se nenhum trecho servir, ou nenhum tema nem projeto se aplicar, responda relevante=false, trecho "", temas [] e projetos [].
7. Seja imparcial: não escolha pelo partido nem pela opinião expressa; escolha o trecho mais informativo.

Temas:
${lista}
${projetos.length ? `
Projetos em discussão no Congresso:
${projetos.map(linhaProjeto).join('\n')}
` : ''}
Fala de ${fala.parlamentar} (${fala.partido}-${fala.uf}, ${fala.casa === 'senado' ? 'Senado' : 'Câmara'}), ${fala.data}, ${fala.tipo || 'discurso'}:
<<<FALA
${texto}
FALA>>>

Responda só com JSON no formato {"relevante": boolean, "trecho": string, "temas": [string], "projetos": [string], "motivo": string}.`;
}

// Texto da IA -> objeto. Aceita JSON puro, com cerca de código ou com texto em volta.
export function extrairJson(texto) {
  if (texto && typeof texto === 'object') return texto;
  const t = String(texto ?? '').trim();
  try {
    return JSON.parse(t);
  } catch {
    const ini = t.indexOf('{');
    const fim = t.lastIndexOf('}');
    if (ini >= 0 && fim > ini) return JSON.parse(t.slice(ini, fim + 1));
    throw new Error('A IA não respondeu em JSON.');
  }
}

const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Acha o trecho da IA na transcrição. Só tolera diferença de espaço/quebra de linha e aspas em volta;
// devolve o texto como está na transcrição oficial (nunca o da IA) e o parágrafo onde ele está.
export function localizarLiteral(transcricao, trechoIa) {
  const limpo = String(trechoIa ?? '').trim().replace(/^["“”'«»]+|["“”'«»]+$/g, '').trim();
  const palavras = limpo.split(/\s+/).filter(Boolean);
  if (!palavras.length) return null;
  const m = new RegExp(palavras.map(escaparRegex).join('\\s+')).exec(transcricao);
  if (!m) return null;
  const trecho = m[0];
  const ini = transcricao.lastIndexOf('\n', m.index) + 1;
  const quebra = transcricao.indexOf('\n', m.index + trecho.length);
  let contexto = transcricao.slice(ini, quebra < 0 ? transcricao.length : quebra).trim();
  if (ini === 0) {
    const sem = semCabecalho(contexto);
    if (sem.includes(trecho)) contexto = sem;
  }
  return { trecho, contexto };
}

// Confere a resposta da IA. Devolve { tipo: 'citacao', trecho, contexto, temas, projetos, motivo },
// { tipo: 'nada', motivo } ou { tipo: 'rejeitada', motivo } (trecho que não bate: descartado).
// `slugsProjetos`: identificadores dos projetos do prompt. Citação precisa de um tema ou de um projeto.
export function conferirResposta(resposta, transcricao, slugsAtivos, slugsProjetos = []) {
  const r = extrairJson(resposta);
  const motivo = String(r.motivo ?? '').trim().slice(0, 500);
  const valida = (lista, aceitos) => [...new Set((Array.isArray(lista) ? lista : []).map(String))].filter((s) => aceitos.includes(s));
  const temas = valida(r.temas, slugsAtivos);
  const projetos = valida(r.projetos, slugsProjetos);
  if (!r.relevante || !String(r.trecho ?? '').trim()) return { tipo: 'nada', motivo: motivo || 'Nada relevante.' };
  if (!temas.length && !projetos.length) return { tipo: 'nada', motivo: 'Nenhum tema ativo nem projeto se aplica.' };
  const achado = localizarLiteral(transcricao, r.trecho);
  if (!achado) return { tipo: 'rejeitada', motivo: 'Trecho da IA não existe palavra por palavra na transcrição.', trechoIa: String(r.trecho) };
  if (achado.trecho.length < TRECHO_MIN || achado.trecho.length > TRECHO_MAX * 1.5) {
    return { tipo: 'rejeitada', motivo: `Trecho com ${achado.trecho.length} caracteres, fora do tamanho aceito.`, trechoIa: String(r.trecho) };
  }
  return { tipo: 'citacao', ...achado, temas, projetos, motivo };
}
