// Uso: npm run migrar
// Copia os JSON antigos de data/ (parlamentares, temas, citações) para o MySQL.
// Pode rodar de novo sem duplicar: o que já existe no banco é mantido como está.
import { readFile } from 'node:fs/promises';
import { conectar, paraDatetime } from './conexao.mjs';

const ler = async (arquivo) => {
  try {
    return JSON.parse(await readFile(new URL(`../data/${arquivo}`, import.meta.url), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
};

const parlamentares = await ler('parlamentares.json');
const temas = await ler('temas.json');
const citacoes = await ler('citacoes.json');
const n = { parlamentares: 0, temas: 0, falas: 0, citacoes: 0, temasLigados: 0 };

const db = await conectar();
try {
  await db.beginTransaction();

  const inserirParlamentar = async (p) => {
    const [r] = await db.execute(
      `INSERT IGNORE INTO parlamentares (casa, id_oficial, nome, partido, uf, ativo) VALUES (?, ?, ?, ?, ?, ?)`,
      [p.casa, p.id, p.nome, p.partido, p.uf, p.ativo],
    );
    n.parlamentares += r.affectedRows;
  };
  for (const p of parlamentares) await inserirParlamentar(p);

  for (const t of temas) {
    const [r] = await db.execute(
      `INSERT IGNORE INTO temas (slug, nome, tipo, descricao, palavras_chave, ementa, link, ativo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.slug, t.nome, t.tipo, t.descricao ?? null, JSON.stringify(t.palavrasChave ?? []),
        t.ementa ?? null, t.link ?? null, t.ativo],
    );
    n.temas += r.affectedRows;
  }

  const [linhasTemas] = await db.query('SELECT id, slug FROM temas');
  const idTema = new Map(linhasTemas.map((t) => [t.slug, t.id]));

  for (const c of citacoes) {
    const idOficial = Number(c.parlamentarId);
    if (!Number.isInteger(idOficial)) {
      console.warn(`Pulando ${c.id}: parlamentarId "${c.parlamentarId}" não é um id oficial`);
      continue;
    }
    // Parlamentar que saiu do JSON mas tem citação: entra desativado.
    await inserirParlamentar({ casa: c.casa, id: idOficial, nome: c.parlamentar, partido: c.partido, uf: c.uf, ativo: false });
    const [[{ id: parlamentarId }]] = await db.execute(
      'SELECT id FROM parlamentares WHERE casa = ? AND id_oficial = ?', [c.casa, idOficial],
    );

    const data = paraDatetime(c.data);
    // O JSON antigo só tinha Câmara. O link antigo era o do Diário (publicado dias depois).
    const codigo = `CD-${idOficial}-${c.data.replace(/\D/g, '').slice(0, 12)}`;
    const [f] = await db.execute(
      `INSERT IGNORE INTO falas (codigo_oficial, parlamentar_id, data, tipo, link_diario, link_sessao, link_video)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [codigo, parlamentarId, data, c.tipoDiscurso ?? '', c.linkTranscricao, c.linkSessao, c.linkVideo],
    );
    n.falas += f.affectedRows;
    const [[{ id: falaId }]] = await db.execute('SELECT id FROM falas WHERE codigo_oficial = ?', [codigo]);

    const status = c.status ?? 'pendente';
    const [r] = await db.execute(
      `INSERT IGNORE INTO citacoes (id, fala_id, trecho, contexto, status, decidido_em)
       VALUES (?, ?, ?, ?, ?, IF(? = 'pendente', NULL, NOW()))`,
      [c.id, falaId, c.trecho, c.contexto, status, status],
    );
    n.citacoes += r.affectedRows;
    if (!r.affectedRows) continue; // já estava no banco: não mexe

    for (const slug of c.temas) {
      if (!idTema.has(slug)) {
        console.warn(`${c.id}: tema "${slug}" não existe, ignorado`);
        continue;
      }
      await db.execute('INSERT IGNORE INTO citacao_temas (citacao_id, tema_id) VALUES (?, ?)', [c.id, idTema.get(slug)]);
      n.temasLigados++;
    }
  }

  await db.commit();
} catch (e) {
  await db.rollback();
  throw e;
} finally {
  await db.end();
}

console.log(
  `Migrado: ${n.parlamentares} parlamentares, ${n.temas} temas, ${n.falas} falas, ` +
    `${n.citacoes} citações (${n.temasLigados} ligações a temas). ` +
    `Lidos do JSON: ${parlamentares.length}, ${temas.length}, ${citacoes.length} citações.`,
);
