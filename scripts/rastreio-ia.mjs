// Trace do Langfuse para uma pergunta avulsa à IA (classificação de projeto, vínculo de citações). A análise de
// falas tem o seu próprio desenho em selecao.mjs. Sem Langfuse ligado (scripts/rastreio.mjs), só chama a IA.
import { propagateAttributes, startActiveObservation } from '@langfuse/tracing';
import { context, ROOT_CONTEXT } from '@opentelemetry/api';
import { modeloEfetivo } from './ia.mjs';
import { usoParaLangfuse } from './rastreio-formato.mjs';

/**
 * Um trace `trace` (chain) com uma generation `geracao`: entrada, prompt, resposta, uso e custo. `aoUsar(uso)`
 * grava o uso e pode devolver o custo (US$), que vai junto. `conferir(resposta)` vira a saída do trace.
 * Devolve o que `conferir` devolver.
 * @template T
 * @param {{ trace: string, geracao: string, motor: string, modelo?: string, prompt: string, esquema: any,
 *   entrada: unknown, pergunta: Function, aoUsar?: (uso: any) => unknown, conferir: (resposta: any) => T,
 *   saida?: (r: T) => unknown, sessionId?: string, tags?: string[], metadata?: Record<string, string> }} o
 * @returns {Promise<T>}
 */
export function perguntaRastreada({ trace, geracao, motor, modelo = '', prompt, esquema, entrada, pergunta, aoUsar = () => {},
  conferir, saida = (r) => r, sessionId, tags = [], metadata = {} }) {
  const nomeModelo = modeloEfetivo(motor, modelo);
  return context.with(ROOT_CONTEXT, () => propagateAttributes({
    traceName: trace,
    sessionId,
    tags: [motor, ...tags],
    metadata: { motor, modelo: nomeModelo, ...metadata },
  }, () => startActiveObservation(trace, async (raiz) => {
    raiz.update({ input: entrada });
    try {
      const resposta = await startActiveObservation(geracao, async (g) => {
        g.update({ model: nomeModelo || motor, input: [{ role: 'user', content: prompt }], metadata: { motor } });
        try {
          const { resposta, uso } = await pergunta(motor, modelo, prompt, esquema);
          const custo = await aoUsar(uso);
          g.update({
            output: resposta,
            usageDetails: usoParaLangfuse(uso),
            ...(typeof custo === 'number' ? { costDetails: { total: custo } } : {}),
          });
          return resposta;
        } catch (e) {
          g.update({ level: 'ERROR', statusMessage: /** @type {Error} */ (e).message });
          throw e;
        }
      }, { asType: 'generation' });
      const r = conferir(resposta);
      raiz.update({ output: saida(r) });
      return r;
    } catch (e) {
      raiz.update({ level: 'ERROR', statusMessage: /** @type {Error} */ (e).message });
      throw e;
    }
  }, { asType: 'chain' })));
}
