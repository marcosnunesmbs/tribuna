# Design

## Context

- `scripts/ia.mjs`: `perguntar(motor, modelo, prompt)` devolve só o JSON da resposta. `gemini()` e
  `openrouter()` descartam o uso; `claude()` lê o JSON da CLI, que traz `usage` e `total_cost_usd`.
- `scripts/selecao.mjs`: `analisar()` chama `perguntar` até 2 vezes por fala; `selecionar()` roda N
  trabalhadores em paralelo e grava em série (`emSerie`), porque a conexão é uma só e tem transação.
- `scripts/execucao.mjs`: cada execução tem id em `execucoes`; `lib/robo.ts testarMotor` chama
  `analisar` fora de execução.
- Formatos das APIs:
  - OpenRouter `usage`: `prompt_tokens`, `prompt_tokens_details.cached_tokens`, `completion_tokens`,
    `completion_tokens_details.reasoning_tokens`, `cost` (US$, já com o preço do provedor).
  - Gemini `usageMetadata`: `promptTokenCount` (inclui o cache), `cachedContentTokenCount`,
    `candidatesTokenCount`, `thoughtsTokenCount`. Sem custo.
  - Catálogo `openrouter.ai/api/v1/models`: `pricing` em US$ por token (`prompt`, `completion`,
    `input_cache_read`, `internal_reasoning`) e `overrides` por `min_prompt_tokens`. Hoje
    `google/gemini-2.5-flash` e `google/gemini-2.5-pro` não estão no catálogo (modelos padrão!);
    `gemini-2.5-flash-lite` e `gemini-3.6-flash` estão.
- Tabelas novas entram em `db/esquema.sql` (`CREATE TABLE IF NOT EXISTS`), aplicado pelo `npm run banco`.

## Goals / Non-Goals

**Goals:**
- Uma linha por chamada à IA, com tokens, custo e origem do custo, ligada à execução e à fala.
- Custo do Gemini estimado com o preço do catálogo do OpenRouter, congelado na linha.
- Preço manual para modelos sem preço, recalculando o passado.
- Painel de custo acumulado na página do robô.

**Non-Goals:**
- Conferir a fatura real do Google ou do OpenRouter (Cloud Billing, `/api/v1/generation`, créditos).
- Limite de gasto ou parada automática por orçamento (fica para depois, se pedido).
- Conversão para reais.
- Custo do Antigravity (a CLI não informa uso).

## Decisions

1. **Uso devolvido junto da resposta.** `perguntar` passa a devolver `{ resposta, uso }`, com `uso`
   normalizado: `{ entrada, entradaCache, saida, raciocinio, custo, idExterno }` (custo `null` quando a
   API não informa). Cada motor traduz o seu formato. Alternativa: guardar o uso num efeito colateral
   global; descartada por causa do paralelo.
2. **`analisar` recebe `aoUsar(uso)`** e o chama logo após cada `perguntar`. Assim, se a segunda
   tentativa falhar, a primeira chamada (já paga) não se perde. `selecionar` empilha e grava o uso em
   série (`emSerie`), na mesma fila das gravações; falha na gravação do uso vira aviso no log e não
   interrompe (ao contrário do erro de banco ao gravar a citação).
3. **Tokens normalizados sem dupla contagem.** `entrada` = total de entrada (com cache);
   `entrada_cache` = parte em cache. Custo pela tabela:
   `(entrada − cache)·prompt + cache·cache_read + saida·completion + raciocinio·(internal_reasoning ou completion)`.
   No Gemini os `thoughtsTokenCount` são cobrados como saída: usar `internal_reasoning` quando existir
   e > 0, senão `completion`. Faixa: o `override` com maior `min_prompt_tokens` ≤ `entrada` substitui os
   campos que trouxer. Função pura `calcularCusto(uso, preco)` em `scripts/custo.mjs`, testada.
4. **Catálogo uma vez por execução**, só quando o motor é Gemini (e no teste do motor). Fica num
   `Map` em memória por 1 h (o painel testa várias vezes). Falha: aviso único no log e linhas "sem preço".
   Modelo do Gemini procurado como `google/<modelo>`; sem `models/` na frente.
5. **Ordem de preço por linha:** custo da API (`api`) → preço manual do admin (`manual`) → catálogo
   (`tabela`) → `sem_preco`. O manual vem antes do catálogo para o admin poder corrigir uma estimativa.
   O preço por token usado é gravado em JSON (`preco`) na linha.
6. **Tabelas:**
   - `uso_ia`: `id`, `execucao_id` NULL (NULL = teste), `teste` BOOLEAN, `fala_id` NULL, `motor`,
     `modelo`, `entrada`, `entrada_cache`, `saida`, `raciocinio` (INT UNSIGNED), `custo_usd`
     DECIMAL(12,8) NULL, `custo_origem` ENUM('api','tabela','manual','sem_preco'), `preco` JSON NULL,
     `id_externo` VARCHAR(100) NULL, `criado_em` DATETIME; índices `(criado_em)`, `(execucao_id)`,
     `(motor, modelo, custo_origem)`. Sem FK para `falas`/`execucoes` (histórico de custo sobrevive).
   - `precos_ia`: `motor`, `modelo` (PK composta), `entrada`, `entrada_cache`, `saida` em US$ por
     milhão, `atualizado_em`.
   O dia do painel é o de Brasília (`CONVERT_TZ` ou intervalo calculado no Node), como nas estatísticas.
7. **Preço manual recalcula**: salvar em `precos_ia` e `UPDATE uso_ia SET custo_usd = …, custo_origem =
   'manual'` nas linhas `sem_preco` e `manual` daquele motor+modelo (nunca nas `api` e `tabela`).
8. **Modelo vazio na configuração** grava o `modeloPadrao` do motor, nunca vazio, para o agrupamento
   por modelo funcionar.
9. **OpenRouter**: enviar `usage: { include: true }` no corpo (garante `cost` na resposta) e guardar o
   `id` da geração em `id_externo` para conferência manual.
10. **Painel** em `app/admin/robo/page.tsx`, seção "Custo da IA" acima do histórico, com período por
    `?custo=7|30|90|tudo` (padrão 30): cartões (total, chamadas, tokens, por citação publicada), barras
    por dia em HTML/CSS (sem biblioteca), tabela por modelo (com "sem preço" e formulário de preço
    inline), coluna "Custo" no histórico. Custo por citação publicada = soma de `uso_ia` das execuções
    do período ÷ citações dessas execuções hoje publicadas; sem publicada, "—". Valores em US$ com 2
    casas (4 quando < 0,01).

## Risks / Trade-offs

- [Estimativa do Gemini ≠ fatura real] → o painel rotula a origem ("estimado pelo catálogo") e o preço
  fica gravado; diferenças de cache implícito ou camada gratuita do AI Studio não aparecem.
- [Modelos padrão fora do catálogo] → as primeiras execuções com `gemini-2.5-flash` ficam "sem preço";
  o painel aponta e o admin informa o preço uma vez.
- [Volume de linhas] → poucas centenas por execução; índice por data basta.
- [Mudança na assinatura de `perguntar`] → só dois chamadores (`analisar` e `listarModelos` não usa);
  testes do importador cobrem `analisar` com motor falso.
