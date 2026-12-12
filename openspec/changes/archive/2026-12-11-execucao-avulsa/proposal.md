# Proposal

## Why

Hoje toda execução do robô é global: coleta todos os parlamentares ativos dos últimos N dias e
analisa todas as falas novas com todos os temas ativos. Não há como varrer as falas de um
parlamentar recém-cadastrado num período longo, nem procurar um tema novo (por exemplo, um projeto
de lei recém-cadastrado) nas falas que já foram analisadas antes de ele existir. O item
"Reprocessar falas ao criar tema" está no planejado justamente por isso.

## What Changes

- Nova **execução avulsa**: uma execução com filtros próprios, disparada pelo painel ou pelo
  terminal, com:
  - parlamentares (0 ou mais, só ativos);
  - temas (0 ou mais, só ativos);
  - período de/até (até 365 dias);
  - motor, modelo, limite e paralelo próprios, sem alterar a configuração salva.
  Exige pelo menos um parlamentar ou um tema.
- **Coleta:** com parlamentar no filtro, coleta só esses parlamentares no período escolhido. Só
  com tema, não coleta.
- **Prompt:** com filtro de tema, a IA recebe só os temas escolhidos. Sem filtro de tema, recebe
  todos os ativos, como hoje.
- **Falas elegíveis:** a execução avulsa nunca mexe em fala que já tem citação (pendente,
  publicada ou descartada). Entram as falas nunca analisadas. As falas analisadas sem citação
  entram só quando há filtro de tema.
- **Prévia obrigatória antes de executar:** mostra o número de falas elegíveis já no banco e o
  custo estimado da IA, com o aviso de que as falas que a coleta ainda vai trazer não entram na
  conta.
- **Registro:** `execucoes` ganha a origem `avulsa` e os filtros usados, visíveis no histórico.
  No Langfuse, os traces dessa execução levam a tag `avulsa` e os filtros nos metadados.
- **Sem mudança:** a execução normal (manual, agendada, terminal) continua como está. A execução
  avulsa usa a mesma trava de exclusividade.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `robo`: novo tipo de execução (avulsa), com filtros, prévia de custo, origem própria no
  histórico e opções no terminal.
- `selecao`: na execução avulsa, as falas elegíveis seguem a nova regra e o pedido à IA leva só
  os temas filtrados.
- `coleta`: a coleta passa a aceitar um subconjunto de parlamentares ativos e um período de/até,
  além dos últimos N dias.

## Impact

- `scripts/coleta.mjs`: parâmetros `parlamentares` (ids) e `de`/`ate`.
- `scripts/selecao.mjs`: parâmetro `filtros` (parlamentares, temas, período), consulta das falas
  elegíveis e temas do prompt.
- `scripts/execucao.mjs`: `abrirExecucao` com filtros e origem `avulsa`; nova função de prévia.
- Regras puras novas (elegibilidade e estimativa), testadas.
- `db/esquema.sql` e `scripts/banco.mjs`: `execucoes.origem` ganha `avulsa`; nova coluna
  `filtros` (JSON).
- `lib/robo.ts`, `app/admin/acoes.ts` e `app/admin/robo/page.tsx`: formulário, prévia, disparo e
  histórico.
- `scripts/importar.mjs`: `--parlamentar=`, `--tema=`, `--de=`, `--ate=` e `--previa`.
- `CLAUDE.md`: documentação do robô; o item "Reprocessar falas ao criar tema" sai do planejado.
- Custo de IA: uma varredura longa pode gerar centenas de chamadas. A prévia e o limite (até
  500 falas) controlam o gasto.
