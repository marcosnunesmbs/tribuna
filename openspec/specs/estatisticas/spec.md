# estatisticas Specification

## Purpose

Medir, de forma anônima e agregada, como as citações publicadas são abertas e compartilhadas, e
mostrar isso só ao admin, sem coletar dado pessoal do visitante.

## Requirements

### Requirement: Só totais diários e anônimos
O sistema MUST guardar as medições apenas como totais por dia, tipo de evento, página e rede ou
origem. MUST NOT gravar IP, user-agent, cookie, identificador, horário exato ou qualquer registro de
evento individual.

#### Scenario: Abertura contada
- **WHEN** um visitante abre uma citação
- **THEN** só o total de aberturas daquela citação naquele dia, para aquela origem, aumenta em 1
- **AND** nada que identifique o visitante é gravado

### Requirement: Contagem de aberturas
O sistema SHALL contar uma abertura quando a página de uma citação publicada, de um parlamentar, de
um tema, de um partido, de um estado, de um projeto acompanhado ou de uma votação de projeto acompanhado é
exibida no navegador. Recarregar a mesma página na mesma aba MUST NOT contar de novo.

#### Scenario: Recarregar
- **GIVEN** o visitante abriu `/citacao/c1`
- **WHEN** recarrega a página na mesma aba
- **THEN** o total não muda

#### Scenario: Robô de prévia
- **WHEN** o robô do WhatsApp busca `/citacao/c1` para montar a prévia
- **THEN** nenhuma abertura é contada

#### Scenario: Buscador
- **WHEN** o Googlebot renderiza `/citacao/c1`
- **THEN** nenhuma abertura é contada

#### Scenario: Página do projeto
- **WHEN** o visitante abre `/projeto/plp-10-2026` pela primeira vez na aba
- **THEN** uma abertura é contada para o projeto `plp-10-2026`

### Requirement: Origem da abertura
Cada abertura MUST ser atribuída a uma origem: a rede da marca `de` do link (WhatsApp, Telegram, X,
Bluesky, Facebook, nativo, link copiado); senão, "stories" quando a citação foi aberta no leitor de
stories do feed; senão, pelo site de onde o visitante veio, a rede social conhecida, "busca",
"interna" (outra página do Tribuna) ou "outro site"; sem nenhuma informação, "direto".

#### Scenario: Link do WhatsApp
- **WHEN** alguém abre `/citacao/c1?de=wa`
- **THEN** a abertura conta para a origem WhatsApp

#### Scenario: Vindo do Google
- **WHEN** alguém chega a `/citacao/c1` a partir de uma busca no Google
- **THEN** a abertura conta para a origem "busca"

#### Scenario: Aberta nos stories
- **WHEN** a citação c1 fica 2 segundos na tela do leitor de stories
- **THEN** conta uma abertura de c1 com a origem "stories"
- **AND** o painel mostra "Stories" entre as origens das aberturas

#### Scenario: Passou rápido nos stories
- **WHEN** a citação c1 aparece no leitor e o visitante avança antes de 2 segundos
- **THEN** nenhuma abertura de c1 é contada

### Requirement: Contagem de cliques em compartilhar
O sistema SHALL contar cada clique numa opção de compartilhar (WhatsApp, Telegram, X, Bluesky,
Facebook, nativo, copiar link, baixar imagem), por citação e por opção. A contagem MUST NOT atrasar
nem impedir a abertura da rede escolhida.

#### Scenario: Clique no X
- **WHEN** o visitante clica em X numa citação
- **THEN** a janela do X abre imediatamente
- **AND** o total de compartilhamentos no X daquela citação no dia aumenta em 1

### Requirement: Contagem de prévias
O sistema SHALL contar, por citação e por rede, cada vez que o robô de prévia de uma rede conhecida
(WhatsApp, Telegram, X, Facebook, Bluesky) busca a imagem do card.

#### Scenario: Link colado no Telegram
- **WHEN** o robô do Telegram busca a imagem da citação `c1`
- **THEN** o total de prévias do Telegram para `c1` no dia aumenta em 1

### Requirement: Proteção contra contagem indevida
O sistema MUST ignorar eventos de robôs conhecidos, de citações inexistentes ou não publicadas e do
navegador de um admin logado. Eventos repetidos da mesma origem de rede para a mesma página e tipo
MUST contar no máximo uma vez por minuto; esse controle MUST ficar só em memória.

#### Scenario: Admin revisando
- **GIVEN** o admin entrou no painel neste navegador
- **WHEN** ele abre citações no site público
- **THEN** nenhuma abertura é contada

#### Scenario: Citação inexistente
- **WHEN** chega um evento para uma citação que não existe ou não está publicada
- **THEN** nada é gravado

#### Scenario: Script repetindo cliques
- **WHEN** o mesmo endereço de rede envia 50 cliques em X para `c1` em um minuto
- **THEN** só 1 é contado

### Requirement: Painel de estatísticas
O painel SHALL ter a página `/admin/estatisticas`, só para admin, com escolha de período (7, 30 ou
90 dias) e: totais de aberturas, cliques em compartilhar e prévias com variação sobre o período
anterior; série por dia; por rede, cliques e aberturas vindas dela; e as citações, parlamentares,
temas, partidos e estados mais abertos.

#### Scenario: Visitante sem sessão
- **WHEN** alguém sem sessão abre `/admin/estatisticas`
- **THEN** é levado ao login

#### Scenario: Período de 30 dias
- **GIVEN** 1.284 aberturas nos últimos 30 dias e 1.088 nos 30 anteriores
- **WHEN** o admin escolhe 30 dias
- **THEN** o painel mostra 1.284 aberturas e variação de +18%

#### Scenario: Parlamentar mais aberto
- **WHEN** o painel lista os parlamentares mais abertos
- **THEN** o total de cada um soma as aberturas das suas citações e da sua página

#### Scenario: Citação excluída
- **GIVEN** uma citação com aberturas foi excluída depois
- **WHEN** o painel lista as mais abertas
- **THEN** ela aparece como "citação excluída", sem quebrar a página

#### Scenario: Sem dados
- **GIVEN** nenhum evento no período
- **WHEN** o admin abre o painel
- **THEN** aparecem zeros e uma mensagem de que ainda não há dados
