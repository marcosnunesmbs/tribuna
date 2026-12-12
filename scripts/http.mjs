// Consulta às APIs abertas das Casas, com nova tentativa em 429 e 5xx (tipo: 'json' ou texto).
// Usado pela coleta de falas (coleta.mjs) e pela de votações (votacoes-camara.mjs, votacoes-senado.mjs).

/** @param {string} url @param {{ tipo?: string, tentativa?: number }} [opcoes] @returns {Promise<any>} */
export async function buscar(url, { tipo = 'json', tentativa = 1 } = {}) {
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
