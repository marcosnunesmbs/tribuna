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
Toda execução MUST rodar a coleta do período em dias e, em seguida, a seleção com o motor
configurado, e registrar origem (manual, agendada, terminal), motor, período, início, fim,
status e contadores.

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
