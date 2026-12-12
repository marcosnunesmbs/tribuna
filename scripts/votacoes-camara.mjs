// Votações do Plenário da Câmara (API de dados abertos), convertidas para o formato comum
// (VotacaoColetada, em votacoes.mjs). Só busca e converte: a gravação fica em coleta-votacoes.mjs.
import { buscar } from './http.mjs';
import { TIPOS_PROJETO, normalizarOrientacao, partidosDaOrientacao } from './votacoes.mjs';

const API = 'https://dadosabertos.camara.leg.br/api/v2';
const PLENARIO = 180;
const HORA = 3_600_000;

/** Todas as páginas de uma lista da API (segue o link "next"). */
async function paginas(/** @type {string} */ url) {
  const tudo = [];
  for (let u = /** @type {string | undefined} */ (url); u; ) {
    const j = await buscar(u);
    tudo.push(...j.dados);
    u = j.links?.find((/** @type {any} */ l) => l.rel === 'next')?.href;
  }
  return tudo;
}

// Listas que mudam pouco, guardadas 1 h em memória (como as do painel de parlamentares).
/** @type {Map<string, { em: number, valor: Promise<any> }>} */
const guardadas = new Map();
function emMemoria(/** @type {string} */ chave, /** @type {() => Promise<any>} */ f) {
  const g = guardadas.get(chave);
  if (g && Date.now() - g.em < HORA) return g.valor;
  const valor = f().catch((e) => { guardadas.delete(chave); throw e; });
  guardadas.set(chave, { em: Date.now(), valor });
  return valor;
}

/** Deputados em exercício hoje: base dos ausentes. @returns {Promise<any[]>} */
export const deputadosEmExercicio = () =>
  emMemoria('deputados', () => paginas(`${API}/deputados?itens=100&ordem=ASC&ordenarPor=nome`));

// Legislatura 57 = 2023 a 2026; uma nova a cada 4 anos.
const legislatura = (/** @type {number} */ ano) => 57 + Math.floor((ano - 2023) / 4);
const blocos = (/** @type {number} */ ano) =>
  emMemoria(`blocos-${legislatura(ano)}`, () => paginas(`${API}/blocos?idLegislatura=${legislatura(ano)}&itens=100`));

const somarDias = (/** @type {string} */ iso, /** @type {number} */ n) =>
  new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Ids das votações do Plenário com data entre `de` e `ate` (AAAA-MM-DD). A API filtra por um critério
 * próprio (devolve nada com início = fim), então a consulta pega um dia a mais de cada lado e a data
 * de cada votação decide.
 */
export async function listarCamara(/** @type {{ de: string, ate: string }} */ { de, ate }) {
  const lista = await paginas(
    `${API}/votacoes?idOrgao=${PLENARIO}&itens=100&dataInicio=${somarDias(de, -1)}&dataFim=${somarDias(ate, 1)}`,
  );
  return lista.filter((v) => v.data >= de && v.data <= ate).map((v) => /** @type {string} */ (v.id));
}

const deMerito = (/** @type {any} */ p) => p && TIPOS_PROJETO.includes(p.siglaTipo);
const ref = (/** @type {any} */ p) => ({ sigla: p.siglaTipo, numero: Number(p.numero), ano: Number(p.ano), idCasa: Number(p.id) });

/**
 * Uma votação completa: detalhe, votos (com os ausentes), orientações e o projeto registrado pela Casa.
 * @param {string} id "2119881-412" @returns {Promise<import('./votacoes.mjs').VotacaoColetada>}
 */
export async function detalharCamara(id) {
  const [det, votosApi] = await Promise.all([
    buscar(`${API}/votacoes/${id}`).then((j) => j.dados),
    buscar(`${API}/votacoes/${id}/votos`).then((j) => j.dados),
  ]);

  // Projeto registrado: a proposição afetada de mérito; senão, a do prefixo do id, se for de mérito.
  let projeto = (det.proposicoesAfetadas ?? []).find(deMerito);
  if (!projeto) {
    const prefixo = String(id).split('-')[0];
    projeto = await buscar(`${API}/proposicoes/${prefixo}`).then((j) => j.dados).catch(() => null);
    if (!deMerito(projeto)) projeto = null;
  }

  const nominal = votosApi.length > 0;
  /** @type {import('./votacoes.mjs').VotoColetado[]} */
  const votos = votosApi.map((/** @type {any} */ v) => ({
    parlamentarId: v.deputado_.id, nome: v.deputado_.nome, partido: v.deputado_.siglaPartido ?? 'S.PART.',
    uf: v.deputado_.siglaUf, votoOficial: v.tipoVoto,
  }));
  /** @type {import('./votacoes.mjs').OrientacaoColetada[]} */
  let orientacoes = [];
  if (nominal) {
    // Ausentes: em exercício e fora da lista de votos (partido e UF de hoje; limitação conhecida).
    const votaram = new Set(votos.map((v) => v.parlamentarId));
    for (const d of await deputadosEmExercicio()) {
      if (!votaram.has(d.id)) votos.push({ parlamentarId: d.id, nome: d.nome, partido: d.siglaPartido, uf: d.siglaUf, votoOficial: 'Ausente' });
    }
    const [ori, bl] = await Promise.all([
      buscar(`${API}/votacoes/${id}/orientacoes`).then((j) => j.dados),
      blocos(Number(String(det.data).slice(0, 4))),
    ]);
    orientacoes = ori.map((/** @type {any} */ o) => ({
      bancada: o.siglaPartidoBloco, orientacao: normalizarOrientacao(o.orientacaoVoto),
      partidos: partidosDaOrientacao(o.siglaPartidoBloco, bl),
    }));
  }

  return {
    casa: 'camara',
    idOficial: String(det.id),
    dataHora: String(det.dataHoraRegistro ?? `${det.data}T00:00:00`).replace('T', ' ').slice(0, 19),
    descricao: det.descricao ?? '',
    aprovada: det.aprovacao === 1 ? true : det.aprovacao === 0 ? false : null,
    nominal,
    secreta: false,
    totais: null,
    projeto: projeto ? ref(projeto) : null,
    linkOficial: projeto ? `https://www.camara.leg.br/propostas-legislativas/${projeto.id}` : null,
    votos,
    orientacoes,
  };
}

/**
 * Dados de um projeto na Câmara, para cadastrar ou atualizar a situação. null se não existir lá.
 * @param {{ sigla: string, numero: number, ano: number, idCasa?: number | null }} p
 */
export async function proposicaoCamara(p) {
  let id = p.idCasa;
  if (!id) {
    const achadas = await buscar(`${API}/proposicoes?siglaTipo=${p.sigla}&numero=${p.numero}&ano=${p.ano}`).then((j) => j.dados);
    id = achadas[0]?.id;
    if (!id) return null;
  }
  const [d, autores] = await Promise.all([
    buscar(`${API}/proposicoes/${id}`).then((j) => j.dados),
    buscar(`${API}/proposicoes/${id}/autores`).then((j) => j.dados).catch(() => []),
  ]);
  const nomes = autores.map((/** @type {any} */ a) => a.nome).filter(Boolean);
  return {
    idCamara: Number(d.id),
    ementa: d.ementa ?? null,
    apresentadoEm: d.dataApresentacao ? String(d.dataApresentacao).slice(0, 10) : null,
    urlTeor: d.urlInteiroTeor ?? null,
    situacao: d.statusProposicao?.descricaoSituacao ?? null,
    autoria: nomes.length ? nomes.join(', ').slice(0, 500) : null,
    casaOrigem: nomes.some((/** @type {string} */ n) => /^Senado Federal/i.test(n)) ? 'senado' : 'camara',
  };
}

/**
 * Projetos de mérito na pauta do Plenário num dia (eventos deliberativos da Câmara).
 * @param {string} dia AAAA-MM-DD @returns {Promise<{ sigla: string, numero: number, ano: number, idCasa: number }[]>}
 */
export async function pautaCamara(dia) {
  const eventos = await buscar(`${API}/eventos?idOrgao=${PLENARIO}&dataInicio=${dia}&dataFim=${dia}&itens=100`).then((j) => j.dados);
  const achados = new Map();
  for (const ev of eventos.filter((/** @type {any} */ e) => /deliberativa/i.test(e.descricaoTipo) && !/n[ãa]o deliberativa/i.test(e.descricaoTipo))) {
    const itens = await buscar(`${API}/eventos/${ev.id}/pauta`).then((j) => j.dados).catch(() => []);
    for (const it of itens) {
      for (const p of [it.proposicao_, it.proposicaoRelacionada_]) {
        if (deMerito(p)) achados.set(`${p.siglaTipo}-${p.numero}-${p.ano}`, ref(p));
      }
    }
  }
  return [...achados.values()];
}

/** Há sessão deliberativa do Plenário em andamento agora? */
export async function sessaoEmAndamentoCamara(/** @type {string} */ dia) {
  const eventos = await buscar(`${API}/eventos?idOrgao=${PLENARIO}&dataInicio=${dia}&dataFim=${dia}&itens=100`).then((j) => j.dados);
  return eventos.some((/** @type {any} */ e) => /em andamento/i.test(e.situacao) && /deliberativa/i.test(e.descricaoTipo)
    && !/n[ãa]o deliberativa/i.test(e.descricaoTipo));
}
