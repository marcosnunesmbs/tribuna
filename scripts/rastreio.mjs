// Rastreio das chamadas à IA no Langfuse (SDK JS v6, sobre OpenTelemetry). Liga só com
// LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY e LANGFUSE_BASE_URL definidas; sem elas, nada é enviado
// e as funções de @langfuse/tracing usadas em selecao.mjs não fazem nada.
//
// Mesmo código no terminal (importar.mjs: inicia depois de carregar o .env.local e encerra no fim)
// e no site (instrumentation.ts: inicia quando o servidor sobe). Não importa conexao.mjs.
// O envio falha em silêncio (o exportador só registra em nível debug). Para ver o motivo:
// OTEL_LOG_LEVEL=debug npm run importar ...
import { LangfuseSpanProcessor } from '@langfuse/otel';
import { NodeSDK } from '@opentelemetry/sdk-node';
const global = /** @type {{ __rastreioTribuna?: { processador: LangfuseSpanProcessor, sdk: NodeSDK } | null }} */ (globalThis);

export const rastreioConfigurado = () =>
  Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY && process.env.LANGFUSE_BASE_URL);

/** Liga o envio ao Langfuse (uma vez por processo). Devolve true se ficou ligado. */
export function iniciarRastreio() {
  if (global.__rastreioTribuna !== undefined) return Boolean(global.__rastreioTribuna);
  if (!rastreioConfigurado()) {
    global.__rastreioTribuna = null;
    return false;
  }
  const processador = new LangfuseSpanProcessor({
    publicKey: process.env.LANGFUSE_PUBLIC_KEY,
    secretKey: process.env.LANGFUSE_SECRET_KEY,
    baseUrl: process.env.LANGFUSE_BASE_URL,
    environment: process.env.LANGFUSE_TRACING_ENVIRONMENT
      || (process.env.NODE_ENV === 'production' ? 'production' : 'development'),
  });
  // Só traces: sem isto o NodeSDK liga exportadores de métricas e logs para localhost:4318.
  process.env.OTEL_METRICS_EXPORTER ||= 'none';
  process.env.OTEL_LOGS_EXPORTER ||= 'none';
  // Sem detecção automática: ela anexaria nome da máquina, linha de comando etc. a cada span.
  const sdk = new NodeSDK({ serviceName: 'tribuna-robo', autoDetectResources: false, spanProcessors: [processador] });
  sdk.start();
  global.__rastreioTribuna = { processador, sdk };
  return true;
}

/** Manda já o que estiver na fila (ex.: depois do "Testar motor", para o trace aparecer na hora). */
export async function descarregarRastreio() {
  await global.__rastreioTribuna?.processador.forceFlush().catch(() => {});
}

/** Fim de processo curto (terminal): manda o que falta e desliga. */
export async function encerrarRastreio() {
  await global.__rastreioTribuna?.sdk.shutdown().catch(() => {});
}
