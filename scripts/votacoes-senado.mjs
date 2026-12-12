// Votações do Plenário do Senado (API de dados abertos), no formato comum (VotacaoColetada, em
// votacoes.mjs). O Senado só publica votações nominais; os ausentes já vêm nos votos (MIS, NCom, LP...).
import { buscar } from './http.mjs';
import { TIPOS_PROJETO } from './votacoes.mjs';

const API = 'https://legis.senado.leg.br/dadosabertos';

/**
 * Votações com data da sessão entre `de` e `ate` (AAAA-MM-DD). Só as de projeto de mérito: votações de
 * autoridades, PRS e afins ficam de fora.
 * @returns {Promise<import('./votacoes.mjs').VotacaoColetada[]>}
 */
export async function votacoesSenado(/** @type {{ de: string, ate: string }} */ { de, ate }) {
  const lista = await buscar(`${API}/votacao?dataInicio=${de}&dataFim=${ate}`);
  return (Array.isArray(lista) ? lista : [])
    .filter((v) => v.dataSessao >= de && v.dataSessao <= ate && TIPOS_PROJETO.includes(v.sigla))
    .map(converter);
}

function converter(/** @type {any} */ v) {
  const secreta = v.votacaoSecreta === 'S';
  return /** @type {import('./votacoes.mjs').VotacaoColetada} */ ({
    casa: 'senado',
    idOficial: String(v.codigoSessaoVotacao),
    // O Senado não informa a hora da votação: fica a data, e a ordem da sessão desempata.
    dataHora: `${v.dataSessao} 00:00:00`,
    ordem: Number(v.sequencialVotacao) || 0,
    descricao: v.descricaoVotacao ?? '',
    aprovada: v.resultadoVotacao === 'A' ? true : v.resultadoVotacao === 'R' ? false : null,
    nominal: true,
    secreta,
    // Na secreta, os votos dizem só "Votou": o placar é o total informado. Na aberta os totais vêm nulos.
    totais: secreta ? { sim: v.totalVotosSim ?? 0, nao: v.totalVotosNao ?? 0, abstencao: v.totalVotosAbstencao ?? 0 } : null,
    projeto: { sigla: v.sigla, numero: Number(v.numero), ano: Number(v.ano), idCasa: Number(v.idProcesso) || null },
    linkOficial: v.codigoMateria ? `https://www25.senado.leg.br/web/atividade/materias/-/materia/${v.codigoMateria}` : null,
    votos: (v.votos ?? []).map((/** @type {any} */ x) => ({
      parlamentarId: Number(x.codigoParlamentar), nome: x.nomeParlamentar, partido: x.siglaPartidoParlamentar ?? 'S/Partido',
      uf: x.siglaUFParlamentar, votoOficial: x.siglaVotoParlamentar ?? '',
    })),
    orientacoes: [],
  });
}

/**
 * Processo no Senado: apelido, ementa, autoria e situação. null se não existir lá.
 * @param {{ sigla: string, numero: number, ano: number }} p
 */
export async function processoSenado(p) {
  const achados = await buscar(`${API}/processo?sigla=${p.sigla}&numero=${p.numero}&ano=${p.ano}`);
  const d = Array.isArray(achados) ? achados[0] : null;
  if (!d) return null;
  return {
    idSenado: Number(d.id) || null,
    apelido: d.apelido || null,
    ementa: d.ementa ?? null,
    autoria: d.autoria ? String(d.autoria).slice(0, 500) : null,
    situacao: d.situacaoAtual ?? null,
    apresentadoEm: d.dataApresentacao ? String(d.dataApresentacao).slice(0, 10) : null,
    casaOrigem: d.casaIdentificadora === 'SF' ? 'senado' : d.casaIdentificadora === 'CD' ? 'camara' : null,
  };
}

const compacta = (/** @type {string} */ dia) => dia.replace(/-/g, '');
const sessoesDoDia = async (/** @type {string} */ dia) => {
  const j = await buscar(`${API}/plenario/agenda/dia/${compacta(dia)}.json`);
  const s = j?.AgendaPlenario?.Sessoes?.Sessao ?? [];
  return Array.isArray(s) ? s : [s];
};

/** Há sessão deliberativa do Senado em andamento agora? */
export async function sessaoEmAndamentoSenado(/** @type {string} */ dia) {
  const s = await sessoesDoDia(dia);
  return s.some((x) => /deliberativa/i.test(x.TipoSessao ?? '') && /andamento|aberta/i.test(x.SituacaoSessao ?? ''));
}

/** Projetos de mérito na Ordem do Dia do Senado num dia. */
export async function pautaSenado(/** @type {string} */ dia) {
  const achados = new Map();
  for (const s of await sessoesDoDia(dia)) {
    const itens = s.Materias?.Materia ?? [];
    for (const m of Array.isArray(itens) ? itens : [itens]) {
      const sigla = m.SiglaMateria ?? m.Sigla;
      const numero = Number(m.NumeroMateria ?? m.Numero);
      const ano = Number(m.AnoMateria ?? m.Ano);
      if (TIPOS_PROJETO.includes(sigla) && numero && ano) achados.set(`${sigla}-${numero}-${ano}`, { sigla, numero, ano });
    }
  }
  return [...achados.values()];
}
