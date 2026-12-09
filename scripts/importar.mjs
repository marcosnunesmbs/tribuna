// Uso: npm run importar            (últimos 30 dias)
//      npm run importar -- 7       (últimos 7 dias)
import { readFile, writeFile } from 'node:fs/promises';
import { escolherTrecho, acharSessao } from './extrair.mjs';

const API = 'https://dadosabertos.camara.leg.br/api/v2';
const raiz = new URL('..', import.meta.url);
const ler = async (a) => JSON.parse(await readFile(new URL(a, raiz), 'utf8'));
const dia = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);

async function api(caminho, tentativa = 1) {
  const r = await fetch(API + caminho, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) {
    if (tentativa < 3 && (r.status === 429 || r.status >= 500)) {
      await new Promise((ok) => setTimeout(ok, 2000 * tentativa));
      return api(caminho, tentativa + 1);
    }
    throw new Error(`${r.status} em ${caminho}`);
  }
  return r.json();
}

const dias = Number(process.argv[2] ?? 30);
const fim = dia(new Date());
const inicio = dia(new Date(Date.now() - dias * 86_400_000));
const temas = await ler('data/temas.json');
const parlamentares = (await ler('data/parlamentares.json')).filter((p) => p.ativo && p.casa === 'camara');
const anteriores = await ler('data/citacoes.json').catch(() => []);
const citacoes = new Map(anteriores.map((c) => [c.id, c]));
const sessoes = new Map();

async function sessoesDo(data) {
  if (!sessoes.has(data)) {
    const r = await api(`/eventos?dataInicio=${data}&dataFim=${data}&idOrgao=180&itens=50`);
    sessoes.set(data, r.dados);
  }
  return sessoes.get(data);
}

for (const p of parlamentares) {
  let novas = 0;
  let lidos = 0;
  for (let pagina = 1; ; pagina++) {
    const r = await api(
      `/deputados/${p.id}/discursos?dataInicio=${inicio}&dataFim=${fim}` +
        `&ordenarPor=dataHoraInicio&ordem=DESC&itens=50&pagina=${pagina}`,
    );
    for (const d of r.dados) {
      lidos++;
      // Parecer é leitura de relatório, não opinião própria.
      if (!d.transcricao || /parecer/i.test(d.tipoDiscurso ?? '')) continue;
      const escolha = escolherTrecho(d.transcricao, temas);
      if (!escolha) continue;
      const id = `c${p.id}-${d.dataHoraInicio.replace(/\D/g, '')}`;
      const sessao = acharSessao(d.dataHoraInicio, await sessoesDo(d.dataHoraInicio.slice(0, 10)));
      if (!citacoes.has(id)) novas++;
      citacoes.set(id, {
        id,
        parlamentarId: String(p.id),
        parlamentar: p.nome,
        partido: p.partido,
        uf: p.uf,
        casa: 'camara',
        data: d.dataHoraInicio,
        tipoDiscurso: d.tipoDiscurso,
        ...escolha,
        linkTranscricao: d.urlTexto || null,
        linkSessao: sessao ? `https://www.camara.leg.br/evento-legislativo/${sessao.id}` : null,
        linkVideo: sessao?.urlRegistro || null,
      });
    }
    if (!r.links?.some((l) => l.rel === 'next')) break;
  }
  console.log(`${p.nome}: ${lidos} discursos lidos, ${novas} citações novas`);
}

await writeFile(new URL('data/citacoes.json', raiz), JSON.stringify([...citacoes.values()], null, 2));
console.log(`Total no feed: ${citacoes.size} (período ${inicio} a ${fim})`);
