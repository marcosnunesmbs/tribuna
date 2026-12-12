// Regras puras das votações do Plenário (Câmara e Senado). Testadas em votacoes.test.mjs.
// Nada aqui acessa rede ou banco: os coletores (votacoes-camara.mjs, votacoes-senado.mjs) e a
// gravação (coleta-votacoes.mjs) usam estas funções para interpretar o que as Casas publicam.

/** @typedef {'camara' | 'senado'} Casa */
/** @typedef {'sim' | 'nao' | 'abstencao' | 'obstrucao' | 'ausente' | 'outro'} Voto */
/** @typedef {'principal' | 'destaque' | 'procedimento' | 'redacao_final' | 'a_classificar'} TipoVotacao */
/** @typedef {{ sigla: string, numero: number, ano: number }} RefProjeto */
/** @typedef {{ parlamentarId: number, nome: string, partido: string, uf: string, votoOficial: string }} VotoColetado */
/** @typedef {{ bancada: string, orientacao: string, partidos: string[] }} OrientacaoColetada */
/**
 * Formato comum das duas Casas (votacoes-camara.mjs, votacoes-senado.mjs).
 * @typedef {{ casa: Casa, idOficial: string, dataHora: string, ordem?: number, descricao: string,
 *   aprovada: boolean | null, nominal: boolean, secreta: boolean,
 *   totais: { sim: number, nao: number, abstencao: number } | null,
 *   projeto: (RefProjeto & { idCasa: number | null }) | null, linkOficial: string | null,
 *   votos: VotoColetado[], orientacoes: OrientacaoColetada[] }} VotacaoColetada
 */

// Tipos de proposição de mérito que viram projeto (os demais, como REQ e DTQ, não).
export const TIPOS_PROJETO = ['PL', 'PLP', 'PEC', 'PDL', 'MPV', 'PLN', 'PLS'];

// Tipos de votação que guardam o voto de cada parlamentar e as orientações. Destaques e procedimentos ficam só
// com o placar: as APIs não dizem o que cada destaque mantém ou suprime. "A classificar" guarda até o admin decidir.
export const TIPOS_COM_VOTOS = ['principal', 'redacao_final', 'a_classificar'];
/** @param {string} tipo */
export const guardaVotos = (tipo) => TIPOS_COM_VOTOS.includes(tipo);

const semAcento = (/** @type {string} */ s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const simples = (/** @type {string} */ s) => semAcento(s).toLowerCase().replace(/\s+/g, ' ').trim();

// Senado: ausências e licenças. Os demais códigos fora de Sim/Não/Abstenção (P-NRV = presente que
// não votou, Presidente, "Votou" da votação secreta) contam como "outro".
const AUSENCIAS_SENADO = new Set(['MIS', 'NCOM', 'LP', 'AP', 'LS', 'LAP', 'LC', 'LG', 'LA', 'AN', 'REP', 'LM', 'ATS']);

/** Voto como veio da Casa → voto normalizado. @returns {Voto} */
export function normalizarVoto(/** @type {string} */ oficial) {
  const v = simples(oficial ?? '');
  if (v === 'sim') return 'sim';
  if (v === 'nao') return 'nao';
  if (v === 'abstencao') return 'abstencao';
  if (v === 'obstrucao') return 'obstrucao';
  if (AUSENCIAS_SENADO.has(String(oficial ?? '').trim().toUpperCase())) return 'ausente';
  if (v === 'ausente') return 'ausente';
  return 'outro';
}

/**
 * Placar contado dos votos normalizados.
 * @param {{ voto: Voto }[]} votos
 */
export function placar(votos) {
  const p = { sim: 0, nao: 0, abstencao: 0, obstrucao: 0, outros: 0, ausentes: 0 };
  for (const { voto } of votos) {
    if (voto === 'sim') p.sim++;
    else if (voto === 'nao') p.nao++;
    else if (voto === 'abstencao') p.abstencao++;
    else if (voto === 'obstrucao') p.obstrucao++;
    else if (voto === 'ausente') p.ausentes++;
    else p.outros++;
  }
  return p;
}

// ---------- Tipo da votação ----------

const PROCEDIMENTO = /requerimento|regime de tramitacao|urgencia|retirada (de|da) (pauta|materia)|adiamento|encerramento da discussao|intersticio|preferencia|calendario especial|verificacao de votacao/;
const DESTAQUE = /destac|\bdtq\b|mantido o texto|suprimid[oa] o texto|votacao em separado/;
const PRINCIPAL_CAMARA = /^(aprovad|rejeitad)[oa]s?,?( por unanimidade,)?( em (primeiro|segundo|1º|2º|1°|2°) turno,)? (o|a|os|as) (projeto|proposta|substitutivo|subemenda substitutiva|medida provisoria|parecer)/;
const PRINCIPAL_SENADO = /^votacao nominal d[oa] (projeto|proposta|medida provisoria|emenda n.{0,4}\d+ \(substitutivo\))/;
// Emendas da outra Casa: no plural (o conjunto) ou sem número ("a Emenda do Senado Federal ao Projeto")
// são a decisão principal; uma emenda numerada sozinha é votação em separado.
const EMENDAS_OUTRA_CASA = /^(aprovad|rejeitad)[oa]s? (a|as) emendas? (do senado|da camara)( federal| dos deputados)?(?<num> n[º°o.]?\s?[\d.,\s e]+)?/;
const EMENDA_AVULSA = /^((aprovad|rejeitad)[oa]s? (a|as)|votacao nominal d[ao]s?) emendas?\b/;

/**
 * Tipo da votação pela descrição oficial.
 * @param {string} descricao @returns {TipoVotacao}
 */
export function classificar(descricao) {
  // "ressalvados os destaques" só avisa que haverá destaques depois; não torna a votação um destaque.
  const d = simples(descricao ?? '').replace(/,?\s*ressalvad[oa]s?[^.;]*/g, '');
  if (!d) return 'a_classificar';
  if (/redacao final|emenda de redacao/.test(d)) return 'redacao_final';
  if (DESTAQUE.test(d)) return 'destaque';
  if (PROCEDIMENTO.test(d)) return 'procedimento';
  const outra = d.match(EMENDAS_OUTRA_CASA);
  if (outra) {
    const plural = /^(aprovad|rejeitad)[oa]s (as) emendas/.test(d);
    return plural || !outra.groups?.num ? 'principal' : 'destaque';
  }
  if (PRINCIPAL_CAMARA.test(d) || PRINCIPAL_SENADO.test(d)) return 'principal';
  if (EMENDA_AVULSA.test(d)) return 'destaque';
  return 'a_classificar';
}

// ---------- Projeto citado, turno, quórum ----------

const NOMES_TIPO = [
  [/projeto de lei complementar/, 'PLP'],
  [/projeto de lei do congresso nacional/, 'PLN'],
  [/projeto de decreto legislativo/, 'PDL'],
  [/projeto de lei/, 'PL'],
  [/proposta de emenda (a|à) constituicao/, 'PEC'],
  [/medida provisoria/, 'MPV'],
];
const CITACAO_EXTENSO = /(projeto de lei complementar|projeto de lei do congresso nacional|projeto de decreto legislativo|projeto de lei|proposta de emenda a constituicao|medida provisoria) n[º°o.]?\s?([\d.]+),? de (\d{4})/;
const CITACAO_SIGLA = /\b(plp|pln|pdl|pl|pec|mpv) n?[º°o.]?\s?([\d.]+)(?:\/|,? de )(\d{4})\b/;

/**
 * Primeiro projeto de mérito citado na descrição ("Proposta de Emenda à Constituição nº 26, de 2026",
 * "PEC nº 26/2026"). @returns {RefProjeto | null}
 */
export function projetoCitado(/** @type {string} */ descricao) {
  const d = simples(descricao ?? '');
  const ext = d.match(CITACAO_EXTENSO);
  const sig = d.match(CITACAO_SIGLA);
  const pos = (/** @type {RegExpMatchArray | null} */ m) => (m ? m.index ?? Infinity : Infinity);
  if (ext && pos(ext) <= pos(sig)) {
    const sigla = NOMES_TIPO.find(([re]) => /** @type {RegExp} */ (re).test(ext[1]))?.[1];
    if (sigla) return { sigla: /** @type {string} */ (sigla), numero: Number(ext[2].replace(/\./g, '')), ano: Number(ext[3]) };
  }
  if (sig) return { sigla: sig[1].toUpperCase(), numero: Number(sig[2].replace(/\./g, '')), ano: Number(sig[3]) };
  return null;
}

/** 1, 2 ou null. */
export function turno(/** @type {string} */ descricao) {
  const d = simples(descricao ?? '');
  if (/primeiro turno|\b1[º°o]? turno/.test(d)) return 1;
  if (/segundo turno|\b2[º°o]? turno/.test(d)) return 2;
  return null;
}

/** Votos Sim exigidos: PEC 3/5 dos membros, PLP maioria absoluta. null = maioria dos presentes. */
export function quorum(/** @type {string} */ sigla, /** @type {Casa} */ casa) {
  if (sigla === 'PEC') return casa === 'camara' ? 308 : 49;
  if (sigla === 'PLP') return casa === 'camara' ? 257 : 41;
  return null;
}

// ---------- Endereço ----------

/** PEC 26/2026 → "pec-26-2026" */
export const slugProjeto = (/** @type {RefProjeto} */ p) => `${p.sigla.toLowerCase()}-${p.numero}-${p.ano}`;

/**
 * "pec-26-2026" → { sigla: 'PEC', numero: 26, ano: 2026, canonico: true }. Maiúsculas valem, mas não
 * são canônicas (a página redireciona). null se não for um endereço de projeto.
 */
export function lerSlug(/** @type {string} */ slug) {
  const m = String(slug ?? '').match(/^([a-z]{2,4})-(\d{1,6})-(\d{4})$/i);
  if (!m) return null;
  const ref = { sigla: m[1].toUpperCase(), numero: Number(m[2]), ano: Number(m[3]) };
  return { ...ref, canonico: slug === slugProjeto(ref) };
}

// ---------- Orientação de bancada (Câmara) ----------

const SEM_PARTIDO = /^(governo|oposicao|maioria|minoria)$/;
// "UNIÃO, PP, PSD, Federação PSDB CIDADANIA" → ["UNIÃO", "PP", "PSD", "PSDB", "CIDADANIA"]
const partidosDoNome = (/** @type {string} */ nome) =>
  nome.split(/,\s*/).flatMap((p) => p.trim().replace(/^Federa[çc][ãa]o\s+/i, '').split(/\s+/)).filter(Boolean);
// A Câmara abrevia o bloco com as 3 primeiras letras de cada partido: "Bl UniPpPsd...".
const abreviar = (/** @type {string[]} */ partidos) =>
  partidos.map((p) => { const s = semAcento(p).toLowerCase().slice(0, 3); return s[0].toUpperCase() + s.slice(1); }).join('');

/**
 * Partidos a que a orientação de uma bancada se aplica.
 * @param {string} bancada "PL", "Fdr PT-PCdoB-PV", "Bl UniPpPsd...", "Governo"
 * @param {{ nome: string }[]} blocos blocos da legislatura (API /blocos)
 */
export function partidosDaOrientacao(bancada, blocos = []) {
  const b = (bancada ?? '').trim();
  if (SEM_PARTIDO.test(simples(b))) return [];
  if (/^fdr\s/i.test(b)) return b.replace(/^fdr\s+/i, '').split('-').map((s) => s.trim()).filter(Boolean);
  if (/^bl\s/i.test(b)) {
    const prefixo = b.replace(/^bl\s+/i, '').replace(/\.+$/, '').trim();
    const bloco = blocos.find((x) => abreviar(partidosDoNome(x.nome)).startsWith(prefixo));
    return bloco ? partidosDoNome(bloco.nome) : [];
  }
  return [b];
}

/** Orientação vazia = a bancada liberou o voto. */
export const normalizarOrientacao = (/** @type {string} */ o) => (o ?? '').trim() || 'Liberou';

/**
 * Orientação que vale para um partido: a do próprio partido antes da de bloco ou federação.
 * @param {string} partido @param {{ bancada: string, orientacao: string, partidos: string[] }[]} orientacoes
 */
export function orientacaoDoPartido(partido, orientacoes) {
  const direta = orientacoes.find((o) => o.bancada === partido);
  if (direta) return direta.orientacao;
  return orientacoes.find((o) => o.bancada !== partido && o.partidos.includes(partido))?.orientacao ?? null;
}

/** true/false quando houve orientação Sim ou Não; null quando não dá para dizer. */
export function seguiuOrientacao(/** @type {Voto} */ voto, /** @type {string | null} */ orientacao) {
  if (orientacao === 'Sim') return voto === 'sim';
  if (orientacao === 'Não') return voto === 'nao';
  return null;
}

// ---------- Título do resultado ----------

const FEMININO = new Set(['PEC', 'MPV']);
const NOME_CASA = { camara: 'Câmara', senado: 'Senado' };
// Artigo pelo começo do apelido; sem palpite seguro, o apelido vai entre aspas, sem artigo.
const ARTIGO_A = /^(lei|pec|proposta|medida|mp|reforma|politica|nova|cide|taxa|contribuicao|emenda)\b/;
const ARTIGO_O = /^(pl|plp|projeto|marco|estatuto|codigo|novo|programa|pacote|imposto|fundo|regime)\b/;

/**
 * "Câmara aprova a PEC do ajuste fiscal em 1º turno". Sem IA: só a Casa, o resultado, o projeto e o turno.
 * @param {{ casa: Casa, aprovada: boolean | null, sigla: string, numero: number, ano: number,
 *   apelido?: string | null, turno?: number | null }} r
 */
export function tituloResultado(r) {
  const verbo = r.aprovada === true ? 'aprova' : r.aprovada === false ? 'rejeita' : 'conclui a votação de';
  let nome;
  if (r.apelido) {
    const a = simples(r.apelido);
    const artigo = ARTIGO_A.test(a) ? 'a ' : ARTIGO_O.test(a) ? 'o ' : null;
    nome = artigo ? artigo + r.apelido : `“${r.apelido}”`;
  } else {
    nome = `${FEMININO.has(r.sigla) ? 'a' : 'o'} ${r.sigla} ${r.numero}/${r.ano}`;
  }
  if (r.aprovada == null && nome.startsWith('a ')) nome = nome.slice(2);
  else if (r.aprovada == null && nome.startsWith('o ')) nome = nome.slice(2);
  const t = r.turno ? ` em ${r.turno}º turno` : '';
  return `${NOME_CASA[r.casa]} ${verbo} ${nome}${t}`;
}

/** "aprovada"/"aprovado" pelo gênero da sigla. */
export const resultadoPorExtenso = (/** @type {string} */ sigla, /** @type {boolean | null} */ aprovada) =>
  aprovada == null ? 'votado' : `${aprovada ? 'aprovad' : 'rejeitad'}${FEMININO.has(sigla) ? 'a' : 'o'}`;

// ---------- Agendamento ----------

export const INTERVALO_SESSAO = 10; // minutos entre coletas com sessão em andamento

/**
 * Qual rotina o agendador deve rodar agora (hora de Brasília). Cada rotina diária roda uma vez por dia, a
 * partir da sua hora (situação 6h, pauta 7h, repasse de 3 dias 23h); fora delas, 'sessao' pede a coleta de
 * hoje se houver sessão em andamento (quem chama confere) e já passaram 10 min da última.
 * @param {{ hoje: string, hora: number, situacaoEm: string | null, pautaEm: string | null, repasseEm: string | null,
 *   minutosDesdeColeta: number | null }} s
 * @returns {'situacao' | 'pauta' | 'repasse' | 'sessao' | null}
 */
export function rotinaDaVez(s) {
  if (s.hora >= 6 && s.situacaoEm !== s.hoje) return 'situacao';
  if (s.hora >= 7 && s.pautaEm !== s.hoje) return 'pauta';
  if (s.hora >= 23 && s.repasseEm !== s.hoje) return 'repasse';
  if (s.minutosDesdeColeta == null || s.minutosDesdeColeta >= INTERVALO_SESSAO) return 'sessao';
  return null;
}

// ---------- Citações que mencionam o projeto ----------

const NOME_EXTENSO = {
  PL: 'projeto de lei', PLP: 'projeto de lei complementar', PEC: 'proposta de emenda a constituicao',
  PDL: 'projeto de decreto legislativo', MPV: 'medida provisoria', PLN: 'projeto de lei do congresso nacional',
  PLS: 'projeto de lei do senado',
};

/**
 * O texto fala deste projeto? "PEC 26", "PEC nº 26/2026", "Proposta de Emenda à Constituição nº 26, de 2026"
 * ou o apelido (com 8 letras ou mais, para não casar palavras soltas). Número com outro ano não conta.
 * @param {string} texto @param {RefProjeto & { apelido?: string | null }} p
 */
export function mencionaProjeto(texto, p) {
  const t = simples(texto ?? '');
  const num = String(p.numero);
  const numComPonto = p.numero >= 1000 ? `${num.slice(0, -3)}\\.${num.slice(-3)}` : num;
  const nomes = [p.sigla.toLowerCase(), NOME_EXTENSO[/** @type {keyof typeof NOME_EXTENSO} */ (p.sigla)]].filter(Boolean);
  const re = new RegExp(String.raw`(?:^|[^a-z])(?:${nomes.join('|')}) (?:n[º°o.]?\s?)?(?:${num}|${numComPonto})(?![\d.]*\d)(?<resto>(?:\/|,? de )\d{4})?`, 'g');
  for (const m of t.matchAll(re)) {
    const ano = m.groups?.resto?.match(/\d{4}/)?.[0];
    if (!ano || Number(ano) === p.ano) return true;
  }
  const apelido = simples(p.apelido ?? '');
  return apelido.replace(/[^a-z]/g, '').length >= 8 && t.includes(apelido);
}
