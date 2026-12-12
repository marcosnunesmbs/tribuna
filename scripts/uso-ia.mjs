// Registro do uso e do custo de cada chamada à IA (tabela uso_ia). Recebe a conexão pronta.
// Nada aqui pode derrubar a análise: quem chama trata o erro como aviso.
import { escolherCusto, precoDoCatalogo, precoManual } from './custo.mjs';
import { MOTORES, catalogoOpenrouter } from './ia.mjs';

/** Modelo efetivo: o configurado ou o padrão do motor (nunca vazio, para agrupar no painel). */
export const modeloEfetivo = (motor, modelo) => (modelo || MOTORES[motor]?.modeloPadrao || '').trim();

// "2026-12-09 14:05:00" em Brasília, como o resto do banco (não depende do fuso da conexão).
const agoraBrasilia = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(new Date());

/**
 * Preços para um motor/modelo, buscados uma vez por execução: o manual do admin e o do catálogo
 * do OpenRouter (Gemini sempre; OpenRouter só serve de reserva se a API não devolver o custo).
 * Falha do catálogo vira um aviso só, e as chamadas ficam "sem preço".
 * @param {any} db
 * @param {string} motor
 * @param {string} modelo
 * @param {(texto: string) => unknown} [aviso]
 */
export async function carregarPrecos(db, motor, modelo, aviso = () => {}) {
  const mod = modeloEfetivo(motor, modelo);
  let manual = null;
  let catalogo = null;
  try {
    const [[linha]] = await db.execute('SELECT entrada, entrada_cache, saida FROM precos_ia WHERE motor = ? AND modelo = ?', [motor, mod]);
    manual = precoManual(linha);
  } catch (e) {
    aviso(`AVISO: não consegui ler o preço manual de ${motor}/${mod}: ${e.message}`);
  }
  if (motor === 'gemini' || motor === 'openrouter') {
    try {
      catalogo = precoDoCatalogo(await catalogoOpenrouter(), motor, mod);
      if (!catalogo && !manual && motor === 'gemini') {
        aviso(`AVISO: ${mod} não está no catálogo do OpenRouter; o custo fica "sem preço" até o admin informar o preço em /admin/robo.`);
      }
    } catch (e) {
      aviso(`AVISO: catálogo de preços indisponível (${e.message}); custo fica "sem preço".`);
    }
  }
  return { manual, catalogo };
}

/** Grava uma chamada. `uso` null (motor sem informação) não grava nada. */
export async function gravarUso(db, { execucaoId = null, teste = false, falaId = null, projetoId = null, motor, modelo, uso, precos = {} }) {
  if (!uso) return null;
  const { custo, origem, preco } = escolherCusto(uso, precos);
  await db.execute(
    `INSERT INTO uso_ia (execucao_id, teste, fala_id, projeto_id, motor, modelo, entrada, entrada_cache, saida, raciocinio,
       custo_usd, custo_origem, preco, id_externo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [execucaoId, teste, falaId, projetoId, motor, modeloEfetivo(motor, modelo), uso.entrada, uso.entradaCache, uso.saida,
      uso.raciocinio, custo, origem, preco ? JSON.stringify(preco) : null,
      uso.idExterno ? String(uso.idExterno).slice(0, 120) : null, agoraBrasilia()],
  );
  return { custo, origem };
}
