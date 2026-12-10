# Proposal

## Why

O robô chama a IA a cada fala analisada, e com Gemini ou OpenRouter cada chamada custa dinheiro, mas
hoje o uso devolvido pelas APIs (tokens de entrada, de saída, de cache, de raciocínio, custo) é
jogado fora. O admin não sabe quanto uma execução custou, quanto já gastou no mês nem qual modelo sai
mais caro por citação publicada.

## What Changes

- Toda chamada à IA feita pelo robô ou pelo "Testar motor" grava uma linha de uso: motor, modelo,
  execução (ou teste), fala, tokens de entrada, de entrada em cache, de saída e de raciocínio, custo
  em US$ e de onde veio o custo.
- OpenRouter: o custo vem da própria resposta da API (`usage.cost`), que já inclui o preço do provedor.
- Gemini (AI Studio): a API devolve só os tokens. O custo é calculado com o preço do mesmo modelo no
  catálogo público do OpenRouter (`google/<modelo>`), respeitando a faixa de preço de prompts longos.
  O preço usado fica gravado na linha, para o número não mudar se o catálogo mudar depois.
- Modelo sem preço no catálogo: os tokens são gravados e a linha fica "sem preço". O admin pode
  informar no painel o preço por milhão de tokens desse modelo; as linhas sem preço passam a ter custo.
- Claude Code e Antigravity: grava o que a CLI devolver (Claude Code informa custo; sem uso, nada).
  Palavras-chave não chama IA e não grava nada.
- Painel do admin, na página do robô: custo acumulado no período (7, 30, 90 dias, tudo), por dia,
  por modelo, por execução, número de chamadas, tokens e custo por citação publicada. A lista de
  execuções ganha a coluna de custo.
- Falha ao buscar o catálogo de preços ou ao gravar o uso nunca derruba a análise: só gera aviso no
  log da execução.

## Capabilities

### New Capabilities
- `custo-ia`: registro do uso e do custo de cada chamada à IA, preço por modelo (da API, do catálogo
  do OpenRouter ou informado pelo admin) e painel de custo acumulado.

### Modified Capabilities
- `robo`: o histórico de execuções passa a mostrar o custo de cada execução.

## Impact

- Banco: tabelas novas `uso_ia` (uma linha por chamada) e `precos_ia` (preço informado pelo admin),
  via `ALTERACOES` em `scripts/banco.mjs`.
- `scripts/ia.mjs`: `gemini()`, `openrouter()` e `claude()` passam a devolver o uso junto da resposta;
  função pura de cálculo de custo a partir do preço (testada).
- `scripts/selecao.mjs` e `scripts/execucao.mjs`: repassar o uso de cada chamada (incluindo a segunda
  tentativa) para gravação, com o id da execução; catálogo buscado uma vez por execução.
- `lib/robo.ts` (`testarMotor`): grava o uso como teste.
- `lib/dados.ts`: consultas de custo; `app/admin/robo/page.tsx`: seção de custos e coluna nova;
  `app/admin/acoes.ts`: ação para salvar preço manual.
- Rede: uma chamada a `openrouter.ai/api/v1/models` por execução com Gemini (já usada para listar
  modelos). Nenhuma chave nova; chaves continuam fora do banco.
