# Robô Specification

## Purpose
Executar coleta e seleção juntas, por pedido do admin, por agendamento ou pelo terminal, uma
execução por vez, com configuração, acompanhamento ao vivo e histórico.

## Scope
Incluído:
- Disparo manual, agendado e pelo terminal
- Exclusividade entre processos
- Configuração do motor, modelos, período, limite, paralelo e agendamento
- Registro, log e contadores de cada execução
- Reanálise de um período

Fora do escopo:
- O que a coleta e a seleção fazem por dentro (ver `coleta` e `selecao`)

## Requirements

### Requirement: Uma execução = coleta + seleção
Toda execução normal MUST rodar a coleta do período em dias e, em seguida, a seleção com o motor
configurado. Na execução avulsa, coleta e seleção seguem os filtros dela (ver "Execução avulsa").
Toda execução MUST registrar origem (manual, agendada, terminal, avulsa), motor, período, início,
fim, status e contadores.

#### Scenario: Execução manual
- GIVEN o admin informa 7 dias e clica "Executar agora"
- WHEN a execução termina
- THEN o histórico mostra a origem manual, os contadores (falas lidas, novas, analisadas,
  citações novas, descartadas por não serem literais, erros) e o log

### Requirement: Uma execução por vez
O sistema MUST permitir só uma execução ao mesmo tempo, mesmo entre processos diferentes (site,
agendador e terminal).

#### Scenario: Pedido durante outra execução
- GIVEN há uma execução rodando
- WHEN o admin pede outra
- THEN a nova não começa e o admin é avisado

#### Scenario: Processo interrompido
- GIVEN um processo morreu no meio de uma execução
- WHEN a próxima execução começa
- THEN a anterior é registrada como interrompida

### Requirement: Acompanhamento ao vivo
Enquanto uma execução roda, o painel SHALL mostrar o log e os contadores atualizados a cada
poucos segundos, sem recarregar a página manualmente.

#### Scenario: Página aberta durante a execução
- GIVEN uma execução em andamento
- WHEN o admin está em `/admin/robo`
- THEN o log e os contadores avançam sozinhos até o fim

### Requirement: Agendamento
O admin SHALL poder ligar a execução periódica com intervalo em horas. O agendador MUST contar o
intervalo a partir da última execução de qualquer origem e MAY ser desligado por variável de
ambiente num processo.

#### Scenario: Intervalo vencido
- GIVEN agendamento ligado a cada 6 horas e a última execução há 7 horas
- WHEN o agendador confere
- THEN uma execução agendada começa em até 1 minuto

#### Scenario: Execução manual recente
- GIVEN agendamento a cada 6 horas e uma execução manual há 1 hora
- WHEN o agendador confere
- THEN nada é disparado

### Requirement: Configuração
O admin SHALL configurar motor, modelo por motor, período padrão (1 a 60 dias), limite de falas
por execução (1 a 500), análises em paralelo (1 a 5) e agendamento. Modelos MUST seguir um formato
seguro de identificador. O painel SHOULD sugerir os modelos disponíveis de cada motor.

#### Scenario: Modelo inválido
- GIVEN o admin digita um modelo com caracteres não permitidos
- WHEN salva
- THEN o modelo anterior é mantido

### Requirement: Reanalisar
O admin SHALL poder devolver à seleção as falas de um período, exceto as que têm citação já
publicada ou descartada, e disparar uma execução.

#### Scenario: Reanálise com citações decididas
- GIVEN 29 falas no período, 5 com citação decidida
- WHEN o admin reanalisa
- THEN 24 falas voltam a ficar sem análise

#### Scenario: Reanálise durante outra execução
- GIVEN uma execução está rodando
- WHEN o admin reanalisa
- THEN as falas voltam à fila e entram na execução seguinte

### Requirement: Terminal
O robô SHALL poder rodar pelo terminal com período, motor, modelo, limite e paralelo opcionais,
registrado no mesmo histórico, respeitando a exclusividade.

#### Scenario: Terminal com execução em curso
- GIVEN o painel está executando
- WHEN alguém roda o robô no terminal
- THEN o terminal informa que já há execução e termina com erro

### Requirement: Custo no histórico de execuções
O histórico de execuções no painel SHALL mostrar o custo de cada execução em US$ (soma das chamadas
à IA dela) e indicar quando parte das chamadas ficou sem preço.

#### Scenario: Execução com Gemini
- **WHEN** uma execução com Gemini termina
- **THEN** a linha dela no histórico mostra o custo somado das chamadas

#### Scenario: Execução sem IA paga
- **WHEN** a execução usou palavras-chave ou não analisou nenhuma fala
- **THEN** a coluna de custo mostra "—"

### Requirement: Execução avulsa
O admin SHALL poder disparar uma execução avulsa com parlamentares ativos, temas ativos e período
de/até de no máximo 365 dias, além de motor, modelo, limite (1 a 500) e paralelo (1 a 5)
próprios. A execução MUST exigir ao menos um parlamentar ou um tema e MUST NOT alterar a
configuração salva do robô.

#### Scenario: Parlamentar recém-cadastrado
- **GIVEN** o deputado fictício João Exemplo foi cadastrado hoje
- **WHEN** o admin roda uma execução avulsa só com ele, de 01/01 a 30/06
- **THEN** a coleta busca só as falas dele nesse período
- **AND** a seleção analisa só as falas dele

#### Scenario: Sem parlamentar nem tema
- **WHEN** o admin tenta executar sem escolher parlamentar nem tema
- **THEN** a execução não começa e o painel pede ao menos um filtro

#### Scenario: Período longo demais
- **WHEN** o admin informa um período de mais de 365 dias, ou com "de" depois de "até"
- **THEN** a execução não começa e o painel explica o motivo

#### Scenario: Configuração salva intacta
- **GIVEN** o robô está configurado com o motor palavras-chave
- **WHEN** o admin roda uma execução avulsa com Gemini
- **THEN** a execução usa Gemini
- **AND** a próxima execução agendada continua usando palavras-chave

### Requirement: Coleta na execução avulsa
A execução avulsa MUST coletar só quando houver parlamentar no filtro, e só esses parlamentares no
período escolhido. Sem parlamentar no filtro, ela MUST pular a coleta e só analisar falas que já
estão no banco.

#### Scenario: Só tema
- **WHEN** o admin roda uma execução avulsa só com o tema "PL 0000/2026 (fictício)"
- **THEN** nenhuma API das Casas é consultada
- **AND** o log informa que a coleta foi pulada

### Requirement: Prévia da execução avulsa
Antes de executar, o painel MUST mostrar uma prévia com o número de falas elegíveis já no banco e
o custo estimado da IA para o motor e modelo escolhidos, avisando que falas trazidas pela coleta
não entram na conta. O botão de executar MUST ficar indisponível até a prévia ser calculada para
os filtros atuais.

#### Scenario: Prévia com custo
- **GIVEN** 180 falas elegíveis no banco e um modelo com preço conhecido
- **WHEN** o admin calcula a prévia
- **THEN** o painel mostra as 180 falas, o limite que será aplicado e o custo estimado em US$
- **AND** o botão de executar fica disponível

#### Scenario: Filtros mudam depois da prévia
- **GIVEN** a prévia já foi calculada
- **WHEN** o admin muda um filtro, o motor ou o modelo
- **THEN** o botão de executar volta a ficar indisponível até uma nova prévia

#### Scenario: Modelo sem preço
- **WHEN** o modelo escolhido não tem preço manual nem no catálogo
- **THEN** a prévia mostra o número de falas e informa que o custo é desconhecido

#### Scenario: Palavras-chave
- **WHEN** o motor escolhido é palavras-chave
- **THEN** a prévia mostra custo zero

### Requirement: Histórico da execução avulsa
O histórico de execuções MUST identificar a execução avulsa e mostrar os filtros usados:
parlamentares, temas e período. O rastreio da IA, quando ligado, MUST marcar as análises dessa
execução como avulsa e levar os filtros.

#### Scenario: Linha no histórico
- **WHEN** uma execução avulsa termina
- **THEN** a linha dela mostra a origem "avulsa", os nomes dos parlamentares e temas e o período

### Requirement: Execução avulsa no terminal
O robô SHALL aceitar no terminal os filtros da execução avulsa (parlamentares, temas, período) e
uma opção que só mostra a prévia, sem executar. Pelo terminal, a execução avulsa MUST respeitar a
exclusividade e entrar no mesmo histórico.

#### Scenario: Só a prévia
- **WHEN** alguém roda o robô no terminal com um tema e a opção de prévia
- **THEN** o terminal mostra as falas elegíveis e o custo estimado
- **AND** nenhuma execução é registrada

#### Scenario: Filtro inexistente
- **WHEN** alguém informa no terminal um parlamentar ou tema que não existe ou está desativado
- **THEN** o terminal informa qual filtro é inválido e termina com erro, sem executar
