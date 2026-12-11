// Coleta: lê os discursos dos parlamentares ativos (Câmara e Senado) e grava as falas com a
// transcrição oficial. Não escolhe trecho: isso é a seleção (selecao.mjs), feita depois.
// Recebe a conexão pronta: serve ao terminal (importar.mjs) e ao painel (lib/robo.ts).
import {
  acharSessao, linksNotasTaquigraficas, inicioTransmissao, faltaNoVideo, segundoNoVideo, trechosDaSessao, acharTrecho,
  paraDatetime,
} from './extrair.mjs';

const CAMARA = 'https://dadosabertos.camara.leg.br/api/v2';
const SENADO = 'https://legis.senado.leg.br/dadosabertos';
const dia = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
const br = (iso) => iso.slice(0, 10).split('-').reverse().join('/'); // 2026-12-04 -> 04/12/2026

async function buscar(url, { tipo = 'json', tentativa = 1 } = {}) {
  const r = await fetch(url, {
    headers: { accept: tipo === 'json' ? 'application/json' : 'text/html, text/plain' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) {
    if (tentativa < 3 && (r.status === 429 || r.status >= 500)) {
      await new Promise((ok) => setTimeout(ok, 2000 * tentativa));
      return buscar(url, { tipo, tentativa: tentativa + 1 });
    }
    throw new Error(`${r.status} em ${url}`);
  }
  return tipo === 'json' ? r.json() : r.text();
}

// Guarda o resultado de cada chave, para não repetir a mesma consulta.
const memo = (f) => {
  const m = new Map();
  return (chave) => (m.has(chave) ? m.get(chave) : (m.set(chave, f(chave)), m.get(chave)));
};

// Devolve { lidas, novas } e chama log(texto) a cada parlamentar.
// Execução normal: todos os ativos, últimos `dias`. Execução avulsa: só `parlamentarIds` (ativos)
// e o período `de`..`ate` ('AAAA-MM-DD').
export async function coletar(db, {
  dias = 30, parlamentarIds = null, de = null, ate = null,
  log = console.log, deveParar = () => false, aoAvancar = () => {},
} = {}) {
  const fim = ate ?? dia(new Date());
  const inicio = de ?? dia(new Date(Date.now() - dias * 86_400_000));
  const soAlguns = Array.isArray(parlamentarIds) && parlamentarIds.length > 0;
  const [parlamentares] = await db.query(
    `SELECT id, casa, id_oficial, nome, partido, uf FROM parlamentares
      WHERE ativo${soAlguns ? ' AND id IN (?)' : ''} ORDER BY casa, nome`,
    soAlguns ? [parlamentarIds] : [],
  );

  // Partido e UF atuais segundo a Casa (troca de partido acontece). O nome fica como cadastrado.
  async function cadastroAtual(p) {
    if (p.casa === 'camara') {
      const s = (await buscar(`${CAMARA}/deputados/${p.id_oficial}`)).dados?.ultimoStatus;
      return { partido: s?.siglaPartido, uf: s?.siglaUf };
    }
    const i = (await buscar(`${SENADO}/senador/${p.id_oficial}.json`)).DetalheParlamentar?.Parlamentar?.IdentificacaoParlamentar;
    return { partido: i?.SiglaPartidoParlamentar, uf: i?.UfParlamentar };
  }

  async function atualizarCadastro(p) {
    const { partido, uf } = await cadastroAtual(p);
    if (!partido || !uf || (partido === p.partido && uf === p.uf)) return;
    await db.query('UPDATE parlamentares SET partido = ?, uf = ? WHERE id = ?', [partido, uf, p.id]);
    log(`${p.nome}: partido/UF atualizado de ${p.partido}-${p.uf} para ${partido}-${uf}`);
    Object.assign(p, { partido, uf }); // as falas novas desta coleta já levam o partido novo
  }

  // Grava a fala. Partido e UF são os do parlamentar na primeira gravação (a filiação da época) e
  // não mudam depois, mesmo que ele troque de partido. Se a transcrição mudou, ela volta a ficar sem análise (analisada_em antes de
  // transcricao: o MySQL aplica as atribuições em ordem). Devolve true se a fala é nova.
  async function gravar(f) {
    // Confere antes: com ON DUPLICATE KEY o affectedRows não distingue "nova" de "igual"
    // (o mysql2 liga FOUND_ROWS e a linha sem mudança também conta 1).
    const [[existente]] = await db.execute('SELECT id FROM falas WHERE codigo_oficial = ?', [f.codigo]);
    await db.execute(
      `INSERT INTO falas (codigo_oficial, parlamentar_id, partido, uf, data, hora_conhecida, tipo, transcricao,
                          link_transcricao, link_diario, link_sessao, link_video, segundo_video,
                          link_trecho_video)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         analisada_em = IF(transcricao <=> VALUES(transcricao), analisada_em, NULL),
         data = VALUES(data), hora_conhecida = VALUES(hora_conhecida), tipo = VALUES(tipo),
         transcricao = VALUES(transcricao), link_transcricao = VALUES(link_transcricao),
         link_diario = VALUES(link_diario), link_sessao = VALUES(link_sessao),
         link_video = VALUES(link_video), segundo_video = VALUES(segundo_video),
         link_trecho_video = VALUES(link_trecho_video)`,
      [f.codigo, f.parlamentarId, f.partido, f.uf, f.data, f.horaConhecida, f.tipo, f.transcricao,
        f.linkTranscricao, f.linkDiario, f.linkSessao, f.linkVideo, f.segundoVideo, f.linkTrechoVideo ?? null],
    );
    return !existente;
  }

  // ---------- Câmara ----------

  const sessoesDoDia = memo((data) =>
    buscar(`${CAMARA}/eventos?dataInicio=${data}&dataFim=${data}&idOrgao=180&itens=50`).then((r) => r.dados),
  );

  // Início real da transmissão no YouTube (a sessão oficial pode abrir minutos antes) e quanto
  // dela ficou fora do vídeo gravado.
  const dadosDoVideo = memo(async (url) => {
    try {
      const html = await buscar(url, { tipo: 'html' });
      return { inicio: inicioTransmissao(html), falta: faltaNoVideo(html) };
    } catch {
      return { inicio: null, falta: null };
    }
  });

  // Vídeo de cada fala, cortado pela Câmara, na página da sessão. Sai horas depois da sessão:
  // fala recente pode ainda não ter (a próxima coleta completa).
  const trechosDoEvento = memo(async (idEvento) => {
    try {
      return trechosDaSessao(await buscar(`https://www.camara.leg.br/evento-legislativo/${idEvento}`, { tipo: 'html' }));
    } catch {
      return [];
    }
  });

  // Notas taquigráficas do deputado no dia: link direto para cada fala, existe no mesmo dia.
  // O link antigo da API (urlTexto) aponta para o Diário, que só sai dias depois.
  const pesquisaDiscursos = (nome, data) =>
    'https://www.camara.leg.br/internet/sitaqweb/resultadoPesquisaDiscursos.asp?' +
    new URLSearchParams({
      txOrador: nome, txPartido: '', txUF: '', dtInicio: br(data), dtFim: br(data), txTexto: '', txSumario: '',
      basePesq: 'plenario', CampoOrdenacao: 'dtSessao', PageSize: '50', TipoOrdenacao: 'DESC', btnPesq: 'Pesquisar',
    });
  const notasDoDia = memo(async (chave) => {
    const [nome, data] = chave.split('|');
    try {
      return linksNotasTaquigraficas(await buscar(pesquisaDiscursos(nome, data), { tipo: 'html' }));
    } catch {
      return [];
    }
  });

  async function importarDeputado(p) {
    let novas = 0;
    let lidos = 0;
    for (let pagina = 1; ; pagina++) {
      const r = await buscar(
        `${CAMARA}/deputados/${p.id_oficial}/discursos?dataInicio=${inicio}&dataFim=${fim}` +
          `&ordenarPor=dataHoraInicio&ordem=DESC&itens=50&pagina=${pagina}`,
      );
      for (const d of r.dados) {
        lidos++;
        // Parecer é leitura de relatório, não opinião própria.
        if (!d.transcricao || /parecer/i.test(d.tipoDiscurso ?? '')) continue;
        const data = d.dataHoraInicio.slice(0, 10);
        const hora = d.dataHoraInicio.slice(11, 16);
        const sessao = acharSessao(d.dataHoraInicio, await sessoesDoDia(data));
        const linkVideo = sessao?.urlRegistro || null;
        const trecho = sessao ? acharTrecho(await trechosDoEvento(sessao.id), p.nome, d.dataHoraInicio) : null;
        // No YouTube, a posição vem do relógio: vale só se o vídeo gravado não perdeu pedaços
        // da transmissão (até 1 min de folga). A hora exata do trecho, se houver, é melhor que a da API.
        const video = linkVideo ? await dadosDoVideo(linkVideo) : null;
        const segundoVideo = video?.falta != null && video.falta <= 60
          ? segundoNoVideo(trecho?.inicio ?? d.dataHoraInicio, video.inicio)
          : null;
        const nota = (await notasDoDia(`${p.nome}|${data}`)).find((n) => n.hora === hora);
        const nova = await gravar(
          {
            codigo: `CD-${p.id_oficial}-${d.dataHoraInicio.replace(/\D/g, '').slice(0, 12)}`,
            parlamentarId: p.id,
            partido: p.partido,
            uf: p.uf,
            data: paraDatetime(d.dataHoraInicio),
            horaConhecida: true,
            tipo: d.tipoDiscurso ?? '',
            transcricao: d.transcricao,
            // Sem o link exato, a busca do dia ainda leva à fala.
            linkTranscricao: nota?.url ?? pesquisaDiscursos(p.nome, data),
            linkDiario: d.urlTexto || null,
            linkSessao: sessao ? `https://www.camara.leg.br/evento-legislativo/${sessao.id}` : null,
            linkVideo,
            segundoVideo,
            linkTrechoVideo: trecho?.url ?? null,
          },
        );
        if (nova) novas++;
      }
      if (!r.links?.some((l) => l.rel === 'next')) break;
    }
    return { lidos, novas };
  }

  // ---------- Senado ----------
  // A API não informa a hora da fala nem vídeo: guarda a data com a hora de abertura da sessão.

  const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

  async function importarSenador(p) {
    let novas = 0;
    let lidos = 0;
    const r = await buscar(
      `${SENADO}/senador/${p.id_oficial}/discursos.json?dataInicio=${inicio.replace(/-/g, '')}&dataFim=${fim.replace(/-/g, '')}`,
    );
    for (const d of lista(r.DiscursosParlamentar?.Parlamentar?.Pronunciamentos?.Pronunciamento)) {
      lidos++;
      const tipo = d.TipoUsoPalavra?.Descricao ?? '';
      if (d.SiglaCasaPronunciamento !== 'SF' || /parecer|relator/i.test(tipo)) continue;
      // Texto integral oficial, em texto puro: é dele que sai a citação literal.
      const transcricao = (await buscar(`${SENADO}/discurso/texto-integral/${d.CodigoPronunciamento}`, { tipo: 'texto' })).trim();
      if (!transcricao) continue;
      const hora = (d.SessaoPlenaria?.HoraInicioSessao ?? '00:00').slice(0, 5);
      const nova = await gravar(
        {
          codigo: `SF-${d.CodigoPronunciamento}`,
          parlamentarId: p.id,
          partido: p.partido,
          uf: p.uf,
          data: paraDatetime(`${d.DataPronunciamento}T${hora}`),
          horaConhecida: false,
          tipo,
          transcricao,
          linkTranscricao: d.UrlTexto || null,
          linkDiario: lista(d.Publicacoes?.Publicacao)[0]?.UrlDiario || null,
          linkSessao: null,
          linkVideo: null,
          segundoVideo: null,
        },
      );
      if (nova) novas++;
    }
    return { lidos, novas };
  }

  let lidas = 0;
  let novas = 0;
  for (const p of parlamentares) {
    if (deveParar()) break;
    try {
      await atualizarCadastro(p);
    } catch (e) {
      log(`Aviso: não foi possível conferir partido/UF de ${p.nome}: ${e.message}`);
    }
    try {
      const r = p.casa === 'senado' ? await importarSenador(p) : await importarDeputado(p);
      lidas += r.lidos;
      novas += r.novas;
      aoAvancar({ lidas, novas });
      log(`${p.nome} (${p.casa === 'senado' ? 'Senado' : 'Câmara'}): ${r.lidos} discursos lidos, ${r.novas} falas novas`);
    } catch (e) {
      log(`ERRO ao coletar ${p.nome}: ${e.message}`);
    }
  }
  log(`Coleta de ${inicio} a ${fim}: ${lidas} discursos lidos, ${novas} falas novas.`);
  return { lidas, novas };
}

