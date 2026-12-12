# Spec Delta

## MODIFIED Requirements

### Requirement: Fonte e recorte
A coleta MUST ler apenas os parlamentares ativos, nas APIs oficiais da Casa de cada um. Na execução
normal, ela lê todos os ativos nos últimos N dias informados pela execução. Na execução avulsa, lê
só os parlamentares ativos do filtro, no período de/até informado. Cada discurso devolvido pela API
vira uma fala de um único orador, com a transcrição oficial.

#### Scenario: Parlamentar desativado
- GIVEN um parlamentar desativado no painel
- WHEN a coleta roda
- THEN as falas dele não são buscadas

#### Scenario: Parecer e fala vazia
- GIVEN um discurso do tipo parecer, ou sem transcrição
- WHEN a coleta roda
- THEN ele não é gravado

#### Scenario: Recorte da execução avulsa
- GIVEN 40 parlamentares ativos e uma execução avulsa com 2 deles, de 01/02 a 31/03
- WHEN a coleta roda
- THEN só as falas desses 2 parlamentares, de 01/02 a 31/03, são buscadas
- AND o partido e a UF são conferidos só para esses 2
