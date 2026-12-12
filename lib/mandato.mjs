// Aba "Mandato" do perfil: leitura das fontes oficiais das Casas, sem rede (testado em lib/mandato.test.mjs).
// Câmara: página do perfil no site (camara.leg.br/deputados/{id}?ano=) + frentes na API. Senado: só APIs.
// Cada seção é lida à parte: o que não casar com o formato esperado vai para `falhas` e some da aba, nunca vira
// número parcial. Só campos permitidos são copiados: nada de CPF, nome civil, nascimento, endereço ou e-mail.

/** Ordem das seções na aba. */
export const SECOES = ['presenca', 'atividade', 'cota', 'gabinete', 'emendas', 'comissoes', 'frentes', 'recursos'];

export const VALIDADE_MS = 12 * 60 * 60 * 1000;

/**
 * A cópia guardada venceu? `mandatoEm` vem do banco em horário de Brasília ("AAAA-MM-DD HH:MM:SS").
 * @param {string | null | undefined} mandatoEm @param {Date} [agora]
 */
export function cacheVencido(mandatoEm, agora = new Date()) {
  if (!mandatoEm) return true;
  const t = Date.parse(`${String(mandatoEm).replace(' ', 'T').slice(0, 19)}-03:00`);
  return Number.isNaN(t) || agora.getTime() - t > VALIDADE_MS;
}

// ---------- Câmara: página do perfil ----------

const ENTIDADES = { nbsp: ' ', rarr: '→', times: '×', amp: '&', quot: '"', lt: '<', gt: '>' };

/** Textos visíveis da página, um por nó, sem espaços sobrando. */
export function textosDaPagina(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#'
      ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : ENTIDADES[e.toLowerCase()] ?? m))
    .split('\n')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** "R$ 1.051.128,63" → 1051128.63. Formato inesperado lança erro (a seção cai em `falhas`). */
export function lerReais(s) {
  const t = String(s ?? '').replace(/^R\$\s*/, '').trim();
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(t)) throw new Error(`valor inesperado: ${s}`);
  return Number(t.replace(/\./g, '').replace(',', '.'));
}

const dataBr = (s) => s.split('/').reverse().join('-'); // DD/MM/AAAA → AAAA-MM-DD

function achar(t, rotulo, de = 0, ate = t.length) {
  for (let i = de; i < ate; i++) if (t[i] === rotulo) return i;
  return -1;
}

function exigir(t, rotulo, de = 0, ate = t.length) {
  const i = achar(t, rotulo, de, ate);
  if (i < 0) throw new Error(`rótulo ausente: ${rotulo}`);
  return i;
}

/** Primeiro texto depois do rótulo (até `janela` adiante) que casa com `re`. */
function depois(t, rotulo, re, de = 0, janela = 4) {
  const i = exigir(t, rotulo, de);
  for (let j = i + 1; j <= i + janela && j < t.length; j++) {
    const m = t[j].match(re);
    if (m) return { m, j };
  }
  throw new Error(`valor ausente depois de: ${rotulo}`);
}

const INTEIRO = /^(\d+)$/;
const REAIS = /^(R\$ )?\d{1,3}(\.\d{3})*,\d{2}$/;
const QTD = /^(\d+) (dias?|reuni(ão|ões))$/;

function presencaDe(t, ancora) {
  const i = exigir(t, ancora);
  const presente = depois(t, 'Presenças', QTD, i, 4);
  const justificadas = depois(t, 'Ausências justificadas', QTD, presente.j, 2);
  const naoJustificadas = depois(t, 'Ausências não justificadas', QTD, justificadas.j, 2);
  return { presente: Number(presente.m[1]), justificadas: Number(justificadas.m[1]), naoJustificadas: Number(naoJustificadas.m[1]) };
}

const LEITORES_CAMARA = {
  presenca: (t) => ({
    plenario: presencaDe(t, 'Sobre Presença em Plenário'),
    comissoes: presencaDe(t, 'Sobre Presença em comissões'),
  }),
  atividade: (t) => {
    const i = exigir(t, 'Atuação no Plenário e Comissões');
    const autoria = depois(t, 'de sua autoria', INTEIRO, i, 2);
    const relatadas = depois(t, 'relatadas', INTEIRO, autoria.j, 2);
    const votacoes = depois(t, 'Votações nominais', INTEIRO, relatadas.j, 4);
    const discursos = depois(t, 'Discursos', INTEIRO, votacoes.j, 3);
    return { autoria: Number(autoria.m[1]), relatorias: Number(relatadas.m[1]),
      votacoesNominais: Number(votacoes.m[1]), discursos: Number(discursos.m[1]) };
  },
  comissoes: (t) => {
    const i = exigir(t, 'É integrante das seguintes comissões:');
    let fim = t.findIndex((s, j) => j > i && (s === 'Foi integrante das seguintes comissões:' || s === 'ver todos' || s.startsWith('Informações atualizadas')));
    if (fim < 0) fim = t.length;
    const lista = [];
    let titulo = null;
    for (let j = i + 1; j < fim; j++) {
      if (t[j] === 'Titular' || t[j] === 'Suplente') titulo = t[j];
      else if (titulo) lista.push({ nome: t[j], titulo });
      else throw new Error('comissão sem titular/suplente');
    }
    return lista;
  },
  cargos: (t, ano) => {
    const i = exigir(t, 'Cargos');
    let fim = t.findIndex((s, j) => j > i && (s === 'ver todos' || s.startsWith('Informações atualizadas')));
    if (fim < 0) fim = t.length;
    const lista = [];
    let j = i + 1;
    if (/^\d{4}$/.test(t[j])) j++;
    while (j < fim) {
      const [cargo, orgao, periodo, fimPeriodo] = [t[j], t[j + 1], t[j + 2] ?? '', t[j + 3] ?? ''];
      let desde; let ate = null;
      const m1 = periodo.match(/^Desde (\d\d\/\d\d\/\d{4})$/);
      const m2 = periodo.match(/^De (\d\d\/\d\d\/\d{4}) a$/);
      if (m1) { desde = dataBr(m1[1]); j += 3; }
      else if (m2 && /^\d\d\/\d\d\/\d{4}$/.test(fimPeriodo)) { desde = dataBr(m2[1]); ate = dataBr(fimPeriodo); j += 4; }
      else throw new Error(`cargo em formato inesperado: ${cargo}`);
      if (!ate || ate >= `${ano}-01-01`) lista.push({ cargo: frase(cargo), orgao, desde, ate });
    }
    return lista;
  },
  emendas: (t) => {
    const i = exigir(t, 'Emendas aprovadas ao orçamento da união');
    let fim = t.findIndex((s, j) => j > i && (s === 'Todas as' || s === 'Gastos e recursos'));
    if (fim < 0) fim = t.length;
    const lista = [];
    for (let j = achar(t, 'Autorizado:', i, fim); j >= 0; j = achar(t, 'Autorizado:', j + 1, fim)) {
      const autorizado = depois(t, 'Autorizado:', REAIS, j, 3);
      const empenhado = depois(t, 'Empenhado:', REAIS, autorizado.j, 3);
      const pago = depois(t, 'Pago:', REAIS, empenhado.j, 3);
      lista.push({ descricao: t[j - 1], autorizado: lerReais(autorizado.m[0]), empenhado: lerReais(empenhado.m[0]), pago: lerReais(pago.m[0]) });
    }
    return lista;
  },
  cota: (t) => {
    const i = t.findIndex((s, j) => s === 'Cota parlamentar' && t.slice(j + 1, j + 4).includes('Percentual gasto'));
    if (i < 0) throw new Error('rótulo ausente: Cota parlamentar');
    const fim = exigir(t, 'Verba de gabinete', i);
    const { gasto, naoUtilizado } = gastoENaoUtilizado(t, i);
    return { gasto, limite: soma(gasto, naoUtilizado), meses: meses(t, i, fim) };
  },
  gabinete: (t) => {
    const i = t.findIndex((s, j) => s === 'Verba de gabinete' && t.slice(j + 1, j + 4).includes('Percentual gasto'));
    if (i < 0) throw new Error('rótulo ausente: Verba de gabinete');
    const { gasto, naoUtilizado } = gastoENaoUtilizado(t, i);
    const pessoal = depois(t, 'Pessoal de gabinete', /^(\d+) pessoas? neste ano, sendo (\d+) ativas?/, i, 3);
    return { gasto, limite: soma(gasto, naoUtilizado), pessoasAtivas: Number(pessoal.m[2]) };
  },
  recursos: (t) => {
    const salario = depois(t, 'Salário mensal bruto', /^\d{1,3}(\.\d{3})*,\d{2}$/, 0, 4);
    const imovel = depois(t, 'Imóvel funcional', /^(Faz uso|Não)/, 0, 3);
    const auxilio = depois(t, 'Auxílio-moradia', /^(Recebe|Não)/, 0, 3);
    const viagens = depois(t, 'Viagens em missão oficial', INTEIRO, 0, 3);
    const desde = t[imovel.j].match(/desde (\d\d\/\d\d\/\d{4})/);
    return {
      salario: lerReais(salario.m[0]),
      imovelFuncional: imovel.m[1] !== 'Não',
      imovelFuncionalDesde: desde ? dataBr(desde[1]) : null,
      auxilioMoradia: auxilio.m[1] !== 'Não',
      viagens: Number(viagens.m[1]),
    };
  },
};

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const soma = (a, b) => Math.round((a + b) * 100) / 100;

function gastoENaoUtilizado(t, i) {
  const gasto = depois(t, 'Gasto', REAIS, i, 2);
  const nao = depois(t, 'Não utilizado', REAIS, gasto.j, 2);
  return { gasto: lerReais(gasto.m[0]), naoUtilizado: lerReais(nao.m[0]) };
}

/** Gasto de cada mês e o percentual do limite do mês (a cota acumula: passa de 100% quando sobrou antes). */
function meses(t, de, ate) {
  const lista = [];
  for (let j = de; j < ate; j++) {
    const n = MESES.indexOf(t[j]);
    if (n < 0) continue;
    const valor = lerReais(t[j + 1]);
    const pct = Number(String(t[j + 2]).replace('%', ''));
    if (!Number.isFinite(pct)) throw new Error(`percentual inesperado em ${t[j]}`);
    lista.push({ mes: n + 1, valor, pct: Math.round(pct * 10) / 10 });
  }
  return lista;
}

/** "2º COORDENADOR ADJUNTO" → "2º coordenador adjunto"; "VICE-LÍDER" → "Vice-líder". */
function frase(s) {
  const t = String(s).toLocaleLowerCase('pt-BR');
  return t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);
}

/** Data mais recente de "Informações ... atualizadas em DD/MM/AAAA HH:MM" (AAAA-MM-DDTHH:MM). */
function atualizacao(t) {
  const datas = t.map((s) => s.match(/atualizadas em (\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)/))
    .filter(Boolean).map((m) => `${m[3]}-${m[2]}-${m[1]}T${m[4]}`).sort();
  return datas.at(-1) ?? null;
}

/**
 * Lê a página do perfil do deputado no ano. Devolve as seções lidas e a lista das que falharam.
 * @param {string} html @param {number} ano
 */
export function lerPerfilCamara(html, ano) {
  const t = textosDaPagina(html);
  /** @type {Record<string, unknown>} */
  const dados = {};
  const falhas = [];
  for (const [secao, ler] of Object.entries(LEITORES_CAMARA)) {
    try {
      dados[secao] = ler(t, ano);
    } catch (e) {
      falhas.push({ secao, motivo: /** @type {Error} */ (e).message });
    }
  }
  return { dados, falhas, atualizadoNaCasa: atualizacao(t) };
}

/** Número de frentes parlamentares (resposta de /deputados/{id}/frentes). */
export function contarFrentes(json) {
  const d = json?.dados;
  if (!Array.isArray(d)) throw new Error('frentes em formato inesperado');
  return d.length;
}

/**
 * Junta a leitura do perfil e das frentes no JSON guardado. `frentes` null = falhou.
 * @param {{ html: string | null, frentes: unknown, ano: number }} f
 */
export function montarMandatoCamara({ html, frentes, ano }) {
  const lido = html ? lerPerfilCamara(html, ano) : { dados: {}, falhas: [{ secao: 'perfil', motivo: 'página não lida' }], atualizadoNaCasa: null };
  const m = { casa: 'camara', ano, atualizadoNaCasa: lido.atualizadoNaCasa, ...lido.dados };
  const falhas = [...lido.falhas];
  try { m.frentes = contarFrentes(frentes); } catch (e) { falhas.push({ secao: 'frentes', motivo: /** @type {Error} */ (e).message }); }
  // Comissões e cargos aparecem juntos na aba.
  return finalizar(m, falhas);
}

// ---------- Senado: APIs ----------

const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

// Votações nominais: sigla do voto de cada senador. Afastado = licença, missão ou atividade autorizada.
const VOTOU = new Set(['Sim', 'Não', 'Abstenção', 'Votou', 'P-NRV', 'Presidente (art. 51 RISF)', 'Obstrução']);
const AFASTADO = new Set(['LS', 'LP', 'LAP', 'LG', 'LC', 'AP', 'MIS', 'REP']);

/**
 * Participação nas votações nominais do Plenário no ano (lista de /votacao com os votos de todos).
 * Só contam as votações em que o senador aparece (suplente fora do exercício não entra).
 * @param {any[]} votacoes @param {number} codigo
 */
export function presencaSenado(votacoes, codigo) {
  if (!Array.isArray(votacoes)) throw new Error('votações em formato inesperado');
  const r = { total: 0, votou: 0, afastado: 0, ausente: 0 };
  for (const v of votacoes) {
    const meu = lista(v.votos).find((x) => Number(x.codigoParlamentar) === Number(codigo));
    if (!meu) continue;
    r.total++;
    const s = String(meu.siglaVotoParlamentar ?? '');
    if (VOTOU.has(s)) r.votou++;
    else if (AFASTADO.has(s) || /^L/.test(s)) r.afastado++;
    else r.ausente++;
  }
  return r;
}

/** Licenças oficiais que tocam o ano: quantas e quantos dias dentro do ano. */
export function licencasSenado(json, ano) {
  const ls = json?.LicencaParlamentar?.Parlamentar?.Licencas;
  if (ls === undefined) throw new Error('licenças em formato inesperado');
  const ini = `${ano}-01-01`; const fim = `${ano}-12-31`;
  let n = 0; let dias = 0;
  for (const l of lista(ls?.Licenca)) {
    const de = l.DataInicio > ini ? l.DataInicio : ini;
    const ate = (l.DataFim ?? fim) < fim ? (l.DataFim ?? fim) : fim;
    if (de > ate) continue;
    n++;
    dias += Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000) + 1;
  }
  return { licencas: n, dias };
}

/** Cota (CEAPS) por categoria, gastos fora da cota, pessoal e benefícios (/senadores/{id}/recursos-utilizados). */
export function deRecursosSenado(json) {
  const d = json?.data?.[0];
  if (!d?.cotas) throw new Error('recursos em formato inesperado');
  const categorias = lista(d.cotas.despesas).filter((x) => Number(x.valor) > 0)
    .map((x) => ({ nome: String(x.recurso), valor: Number(x.valor) })).sort((a, b) => b.valor - a.valor);
  const beneficio = (nome) => {
    const b = lista(d.beneficios).find((x) => String(x.beneficio).toLowerCase() === nome);
    return b ? !/^não/i.test(String(b.utilizacao)) : null;
  };
  const pessoas = lista(d.pessoal).reduce((s, p) => s + Number(p.quantidade ?? 0), 0);
  return {
    cota: { gasto: Number(d.cotas.totalValor), categorias, foraDaCota: Number(d.gastosNaoInclusos?.totalValor ?? 0) },
    gabinete: { pessoasAtivas: pessoas },
    recursos: { imovelFuncional: beneficio('imóvel funcional'), auxilioMoradia: beneficio('auxílio-moradia') },
  };
}

/** Comissões atuais (sem data de fim), titulares primeiro. */
export function deComissoesSenado(json) {
  const p = json?.MembroComissaoParlamentar?.Parlamentar;
  if (!p) throw new Error('comissões em formato inesperado');
  return lista(p.MembroComissoes?.Comissao)
    .filter((c) => !c.DataFim && /^(Titular|Suplente)$/.test(c.DescricaoParticipacao))
    .map((c) => ({ nome: String(c.IdentificacaoComissao?.NomeComissao ?? ''), titulo: c.DescricaoParticipacao }))
    .sort((a, b) => (a.titulo === b.titulo ? 0 : a.titulo === 'Titular' ? -1 : 1));
}

/** Cargos vigentes em algum momento do ano. */
export function deCargosSenado(json, ano) {
  const p = json?.CargoParlamentar?.Parlamentar;
  if (!p) throw new Error('cargos em formato inesperado');
  return lista(p.Cargos?.Cargo)
    .filter((c) => !c.DataFim || c.DataFim >= `${ano}-01-01`)
    .map((c) => ({ cargo: frase(c.DescricaoCargo), orgao: String(c.IdentificacaoComissao?.NomeComissao ?? ''),
      desde: c.DataInicio ?? null, ate: c.DataFim ?? null }))
    .sort((a, b) => String(b.desde).localeCompare(String(a.desde)));
}

/** Autoria (inclui coautoria) e relatorias designadas no ano; discursos da resposta de /senador/{id}/discursos. */
export function atividadeSenado({ autoria, relatoria, discursos, ano }) {
  if (!Array.isArray(autoria) || !Array.isArray(relatoria)) throw new Error('atividade em formato inesperado');
  const pron = discursos?.DiscursosParlamentar?.Parlamentar?.Pronunciamentos;
  if (pron === undefined) throw new Error('discursos em formato inesperado');
  return {
    autoria: autoria.filter((x) => String(x.dataApresentacao ?? '').startsWith(String(ano))).length,
    relatorias: relatoria.filter((x) => String(x.dataDesignacao ?? '').startsWith(String(ano))).length,
    discursos: lista(pron?.Pronunciamento).filter((x) => String(x.DataPronunciamento ?? '').startsWith(String(ano))).length,
  };
}

/**
 * Junta as respostas do Senado no JSON guardado. Resposta null = a requisição falhou.
 * @param {{ codigo: number, ano: number, recursos: any, comissoes: any, cargos: any, licencas: any,
 *   votacoes: any, autoria: any, relatoria: any, discursos: any }} f
 */
export function montarMandatoSenado(f) {
  const m = { casa: 'senado', ano: f.ano, atualizadoNaCasa: null };
  const falhas = [];
  const tentar = (secao, ler) => {
    try { ler(); } catch (e) { falhas.push({ secao, motivo: /** @type {Error} */ (e).message }); }
  };
  tentar('presenca', () => {
    const p = presencaSenado(f.votacoes, f.codigo);
    let lic = null;
    try { lic = licencasSenado(f.licencas, f.ano); } catch { /* licenças são complemento */ }
    m.presenca = { votacoes: p, ...(lic ? { licencas: lic } : {}) };
  });
  tentar('atividade', () => {
    m.atividade = { ...atividadeSenado(f), votacoesNominais: m.presenca?.votacoes.votou ?? null };
  });
  tentar('recursos', () => Object.assign(m, deRecursosSenado(f.recursos)));
  tentar('comissoes', () => { m.comissoes = deComissoesSenado(f.comissoes); });
  tentar('cargos', () => { m.cargos = deCargosSenado(f.cargos, f.ano); });
  return finalizar(m, falhas);
}

function finalizar(m, falhas) {
  // Seções vazias não aparecem; a falha fica registrada com o motivo (o log do servidor mostra).
  return { ...m, falhas: falhas.map((f) => f.secao), motivos: falhas };
}

/** Alguma seção da Casa foi lida? (senão a cópia antiga fica e a aba avisa). */
export function leuAlgo(m) {
  return SECOES.some((s) => m?.[s] != null) || m?.cargos != null;
}
