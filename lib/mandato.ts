// Aba "Mandato": busca nas Casas quando a cópia guardada passou de 12 h (ou não existe), grava e devolve.
// A leitura das respostas é pura e testada em lib/mandato.mjs; aqui só a rede, a trava e o banco.
// Só a aba Mandato chama isto: as outras abas do perfil nunca consultam as Casas.
import { type Casa, gravarMandato, lerMandato } from '@/lib/dados';
import { cacheVencido, leuAlgo, montarMandatoCamara, montarMandatoSenado } from '@/lib/mandato.mjs';

const TEMPO_LIMITE = 8000;
const CABECALHOS = { 'user-agent': 'Mozilla/5.0 (compatible; Tribuna, projeto sem fins lucrativos)' };

export type Mandato = Record<string, unknown> & { casa: Casa; ano: number; falhas?: string[] };
export type ResultadoMandato = { dados: Mandato | null; em: string | null; falhou: boolean };

// Hora de Brasília no formato do banco ("AAAA-MM-DD HH:MM:SS").
const agoraBrasilia = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium' }).format(new Date());
const anoBrasilia = () => Number(agoraBrasilia().slice(0, 4));

async function pegar(url: string, como: 'json' | 'texto' = 'json'): Promise<unknown> {
  try {
    const r = await fetch(url, {
      headers: { ...CABECALHOS, accept: como === 'json' ? 'application/json' : 'text/html' },
      signal: AbortSignal.timeout(TEMPO_LIMITE), cache: 'no-store',
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return como === 'json' ? await r.json() : await r.text();
  } catch (e) {
    console.error(`[mandato] ${url}: ${(e as Error).message}`);
    return null;
  }
}

async function buscarCamara(id: number, ano: number) {
  const [html, frentes] = await Promise.all([
    pegar(`https://www.camara.leg.br/deputados/${id}?ano=${ano}`, 'texto'),
    pegar(`https://dadosabertos.camara.leg.br/api/v2/deputados/${id}/frentes`),
  ]);
  return montarMandatoCamara({ html: html as string | null, frentes, ano });
}

// Todas as votações nominais do ano no Senado (~1,5 MB, com os votos de todos): uma busca vale para todos os
// senadores por 12 h.
const votacoesSenado = new Map<number, { em: number; dados: Promise<unknown> }>();
function votacoesDoAno(ano: number) {
  const guardada = votacoesSenado.get(ano);
  if (guardada && Date.now() - guardada.em < 12 * 3600_000) return guardada.dados;
  const dados = pegar(`https://legis.senado.leg.br/dadosabertos/votacao?dataInicio=${ano}-01-01&dataFim=${ano}-12-31`);
  votacoesSenado.set(ano, { em: Date.now(), dados });
  dados.then((d) => { if (d == null) votacoesSenado.delete(ano); });
  return dados;
}

async function buscarSenado(codigo: number, ano: number) {
  const L = 'https://legis.senado.leg.br/dadosabertos';
  const [recursos, comissoes, cargos, licencas, votacoes, autoria, relatoria, discursos] = await Promise.all([
    pegar(`https://adm.senado.gov.br/adm-dadosabertos/api/v1/senadores/${codigo}/recursos-utilizados?ano=${ano}`),
    pegar(`${L}/senador/${codigo}/comissoes.json`),
    pegar(`${L}/senador/${codigo}/cargos.json`),
    pegar(`${L}/senador/${codigo}/licencas.json`),
    votacoesDoAno(ano),
    pegar(`${L}/processo?codigoParlamentarAutor=${codigo}&dataInicio=${ano}-01-01`),
    pegar(`${L}/processo/relatoria?codigoParlamentar=${codigo}&dataInicio=${ano}-01-01`),
    pegar(`${L}/senador/${codigo}/discursos.json?dataInicio=${ano}0101&dataFim=${ano}1231`),
  ]);
  return montarMandatoSenado({ codigo, ano, recursos, comissoes, cargos, licencas, votacoes, autoria, relatoria, discursos });
}

// Uma busca por parlamentar de cada vez: aberturas simultâneas esperam a mesma.
const emAndamento = new Map<string, Promise<ResultadoMandato>>();

async function buscarEGravar(casa: Casa, id: number, antiga: ResultadoMandato): Promise<ResultadoMandato> {
  const ano = anoBrasilia();
  const m = casa === 'camara' ? await buscarCamara(id, ano) : await buscarSenado(id, ano);
  const { motivos, ...dados } = m as typeof m & { motivos: { secao: string; motivo: string }[] };
  for (const f of motivos) console.error(`[mandato] ${casa}:${id} seção ${f.secao}: ${f.motivo}`);
  if (!leuAlgo(dados)) return { ...antiga, falhou: true };
  const em = agoraBrasilia();
  await gravarMandato(casa, id, dados, em);
  return { dados: dados as Mandato, em, falhou: false };
}

/** Dados do mandato do ano: a cópia guardada, se tem até 12 h; senão, busca na Casa (a antiga volta se falhar). */
export async function dadosDoMandato(casa: Casa, id: number): Promise<ResultadoMandato> {
  const guardada = await lerMandato(casa, id);
  const antiga: ResultadoMandato = { dados: (guardada?.dados as Mandato) ?? null, em: guardada?.em ?? null, falhou: false };
  const doAno = antiga.dados?.ano === anoBrasilia();
  if (guardada && doAno && !cacheVencido(guardada.em)) return antiga;
  const chave = `${casa}:${id}`;
  let busca = emAndamento.get(chave);
  if (!busca) {
    busca = buscarEGravar(casa, id, antiga)
      .catch((e) => {
        console.error(`[mandato] ${chave}: ${(e as Error).message}`);
        return { ...antiga, falhou: true };
      })
      .finally(() => emAndamento.delete(chave));
    emAndamento.set(chave, busca);
  }
  return busca;
}
