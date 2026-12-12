# Spec Delta

## MODIFIED Requirements

### Requirement: Quais falas são analisadas
Na execução normal, a seleção MUST analisar só falas sem análise e com transcrição, das mais
recentes para as mais antigas, até o limite configurado por execução (1 a 500), independentemente
do período da coleta. Na execução avulsa, as falas analisadas seguem a regra de elegibilidade da
execução avulsa. Sem nenhum tema ativo, a seleção MUST NOT analisar nada.

#### Scenario: Fala já analisada
- GIVEN uma fala já analisada
- WHEN a seleção de uma execução normal roda
- THEN a fala não é enviada ao motor

#### Scenario: Mais falas que o limite
- GIVEN 60 falas sem análise e limite 40
- WHEN a seleção roda
- THEN as 40 mais recentes são analisadas e as 20 restantes ficam para a próxima

### Requirement: Pedido à IA
Cada fala MUST ser analisada isoladamente: a IA recebe a transcrição de uma fala de um único
parlamentar (até 60 mil caracteres) e a lista de temas com nome, descrição, ementa e
palavras-chave. Na execução normal, a lista tem todos os temas ativos. Na execução avulsa com
filtro de tema, ela tem só os temas filtrados. A IA SHALL responder se há trecho relevante, o
trecho, os temas e o motivo.

#### Scenario: Nada relevante
- GIVEN uma fala só de cumprimentos e questões de ordem
- WHEN a IA responde que não há trecho relevante
- THEN a fala é marcada como analisada, com o motivo, e nenhuma citação é criada

#### Scenario: Execução avulsa com tema
- GIVEN os temas ativos são "Saúde", "Educação" e "PL 0000/2026 (fictício)"
- WHEN uma execução avulsa filtrada pelo tema "PL 0000/2026 (fictício)" analisa uma fala
- THEN a IA recebe só esse tema
- AND só esse tema pode ser aceito na resposta

## ADDED Requirements

### Requirement: Falas elegíveis na execução avulsa
Na execução avulsa, a seleção MUST considerar só falas com transcrição, no período e dos
parlamentares do filtro (quando houver), e MUST NOT analisar falas que já têm citação em qualquer
status. Falas nunca analisadas MUST entrar. Falas analisadas sem citação MUST entrar só quando houver
filtro de tema. A ordem e o limite são os da execução normal.

#### Scenario: Fala com citação pendente
- **GIVEN** uma fala com citação pendente sobre "Saúde"
- **WHEN** uma execução avulsa filtrada pelo tema "PL 0000/2026 (fictício)" roda no período dela
- **THEN** a fala não é enviada ao motor
- **AND** a citação pendente continua igual

#### Scenario: Tema novo em falas antigas
- **GIVEN** uma fala analisada antes de o tema "PL 0000/2026 (fictício)" existir, sem citação
- **WHEN** uma execução avulsa filtrada por esse tema roda no período dela
- **THEN** a fala é enviada ao motor
- **AND** se houver trecho literal, vira citação pendente com esse tema

#### Scenario: Só parlamentar
- **GIVEN** um parlamentar com uma fala nunca analisada e outra analisada sem citação
- **WHEN** uma execução avulsa só com esse parlamentar roda
- **THEN** só a fala nunca analisada é enviada ao motor

#### Scenario: Fala fora do período
- **GIVEN** uma fala nunca analisada de 10 dias antes do início do período
- **WHEN** uma execução avulsa roda
- **THEN** a fala não é enviada ao motor
