# Tasks

## 1. Banco

- [x] 1.1 Criar `uso_ia` e `precos_ia` em `db/esquema.sql` conforme o design (decisão 6); verificar rodando `npm run banco` duas vezes (idempotente) e `SHOW CREATE TABLE` das duas

## 2. Cálculo puro (`scripts/custo.mjs`)

- [x] 2.1 Criar `calcularCusto(uso, preco)` (entrada sem cache, cache, saída, raciocínio; faixa por `min_prompt_tokens`) e `precoDoCatalogo(catalogo, motor, modelo)` (`google/<modelo>` para o Gemini, sem `models/`); verificar com `scripts/custo.test.mjs` cobrindo: modelo no catálogo, prompt longo na faixa maior, raciocínio sem `internal_reasoning` cobrado como saída, cache, modelo ausente → `null`
- [x] 2.2 Função de escolha da origem (API → manual → tabela → sem preço) e conversão do preço manual (US$/milhão → por token); verificar no mesmo arquivo de teste; incluir no `npm test` e verificar que passa

## 3. Motores devolvem o uso (`scripts/ia.mjs`)

- [x] 3.1 `perguntar` passa a devolver `{ resposta, uso }`; `gemini()` lê `usageMetadata`, `openrouter()` envia `usage: { include: true }` e lê `usage` + `id`, `claude()` lê `usage` e `total_cost_usd`, Antigravity devolve `uso: null`; verificar com um teste de motor real no painel (Gemini e OpenRouter) mostrando os tokens no log do servidor
- [x] 3.2 Buscar o catálogo do OpenRouter com cache em memória de 1 h (reaproveitar a leitura de `listarModelos`); verificar que duas chamadas seguidas fazem um só pedido de rede

## 4. Gravação durante a execução

- [x] 4.1 `analisar` aceita `aoUsar(uso)` e o chama depois de cada `perguntar` (as duas tentativas); verificar com teste do importador usando motor falso que a segunda tentativa gera duas chamadas a `aoUsar`
- [x] 4.2 `selecionar` grava cada uso em `uso_ia` via `emSerie`, com `execucao_id`, `fala_id`, modelo efetivo (padrão do motor quando vazio), custo e origem; erro na gravação vira aviso no log sem parar; verificar rodando `npm run importar -- 1 --motor=gemini --limite=2` e consultando `uso_ia`
- [x] 4.3 `execucao.mjs` carrega catálogo e preços manuais no início quando o motor é Gemini/OpenRouter, com aviso único se o catálogo falhar; verificar simulando falha (URL inválida temporária) e conferindo linhas `sem_preco` e uma única linha de aviso no log

## 5. Teste do motor

- [x] 5.1 `testarMotor` grava o uso com `teste = TRUE` e sem execução, e a mensagem do teste inclui tokens e custo; verificar clicando "Testar" em `/admin/robo` com OpenRouter e Gemini

## 6. Preço manual

- [x] 6.1 Ação `salvarPrecoIa` em `app/admin/acoes.ts` (com `exigirAdmin`, validação de números ≥ 0, toast por `comAviso`) que grava `precos_ia` e recalcula as linhas `sem_preco`/`manual` do motor+modelo; verificar informando preço para `gemini-2.5-flash` e conferindo que as linhas sem preço ganham custo e as `api`/`tabela` não mudam

## 7. Painel

- [x] 7.1 Consultas em `lib/dados.ts`: totais do período (dia de Brasília), por dia, por modelo (com contagem sem preço), custo por execução e custo por citação publicada; verificar com `npx tsc --noEmit` e conferindo os totais contra um `SUM` manual no banco
- [x] 7.2 Seção "Custo da IA" em `app/admin/robo/page.tsx`: seletor 7/30/90/tudo (`?custo=`), cartões, barras por dia, tabela por modelo com formulário de preço nos sem preço, estado vazio "US$ 0,00"; verificar no navegador em 360 px e em desktop, tema claro e escuro
- [x] 7.3 Coluna "Custo" no histórico de execuções ("—" sem uso, marca quando há chamadas sem preço); verificar no navegador com uma execução Gemini e uma de palavras-chave

## 8. Fechamento

- [x] 8.1 Atualizar `CLAUDE.md` (tabelas, origem do custo, catálogo, preço manual) e verificar `npm test` e build numa cópia isolada (não no diretório do `next start`)
