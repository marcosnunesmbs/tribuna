# novidades Specification

## Purpose

Mostrar a quem volta ao feed só as citações publicadas que aquele navegador ainda não viu, em formato
de stories por parlamentar, lembrando o que já foi visto sem cadastro e sem enviar nada ao servidor.

## Requirements

### Requirement: O que é novidade
Uma citação SHALL ser novidade para o navegador quando estiver publicada, a fala estiver dentro da
janela de novidades e ela não constar na lista de vistas daquele navegador. A janela conta a data da
fala, em dias de calendário de Brasília, e o tamanho vem da configuração do painel "Dias das
novidades" (1 a 365, padrão 14): com N dias, entram as falas de hoje e dos N dias anteriores.

#### Scenario: Fala recente aprovada hoje
- **GIVEN** a janela de 14 dias, uma fala de ontem aprovada hoje e nunca vista neste navegador
- **WHEN** o visitante abre o feed
- **THEN** a citação aparece como novidade

#### Scenario: Fala antiga aprovada hoje
- **GIVEN** a janela de 14 dias e uma fala de 20 dias atrás aprovada hoje, nunca vista
- **WHEN** o visitante abre o feed
- **THEN** ela não aparece na faixa de novidades, só no feed

#### Scenario: Janela de 1 dia
- **GIVEN** o admin configurou 1 dia nas novidades
- **WHEN** o visitante abre o feed
- **THEN** entram nas novidades só as falas de hoje e de ontem (horário de Brasília)

### Requirement: Faixa de novidades
A home SHALL mostrar no topo, acima das citações, uma faixa com uma rodinha por parlamentar que tenha
novidade: foto, nome e número de novas. As rodinhas MUST vir da publicação mais recente para a mais
antiga. A faixa MUST continuar no lugar quando o visitante carrega mais citações.

#### Scenario: Dois parlamentares com novidade
- **GIVEN** 3 novidades de Ana Lima (fictícia), a mais recente de ontem, e 1 de Beto Rocha (fictício), de hoje
- **WHEN** o visitante abre o feed
- **THEN** aparecem duas rodinhas, Beto Rocha (1) primeiro e Ana Lima (3) depois

#### Scenario: Carregar mais não refaz a faixa
- **GIVEN** o visitante abriu os stories de Beto Rocha e voltou para a home
- **WHEN** toca em "Carregar mais"
- **THEN** a faixa continua no topo, sem a rodinha de Beto Rocha

### Requirement: Em dia
Sem novidade, a faixa MUST ser substituída por uma única linha "Você está em dia" com a ação "Rever".

#### Scenario: Tudo visto
- **GIVEN** todas as citações da janela de novidades já vistas neste navegador
- **WHEN** o visitante abre o feed
- **THEN** não há rodinhas, só a linha "Você está em dia · Rever"

### Requirement: Leitor de stories
Tocar numa rodinha SHALL abrir em tela cheia as novidades daquele parlamentar, uma por vez, da mais
antiga para a mais nova, com uma barra de progresso por fala. Ao terminar um parlamentar, o leitor MUST
seguir para a próxima rodinha; ao terminar a última, fecha e a faixa mostra "Você está em dia".

#### Scenario: Sequência entre parlamentares
- **GIVEN** as rodinhas Beto Rocha (1) e Ana Lima (3)
- **WHEN** o visitante toca em Beto Rocha e deixa o leitor avançar
- **THEN** depois da fala de Beto Rocha vêm as três de Ana Lima, e o leitor fecha no fim

### Requirement: Conteúdo de cada story
Cada story MUST mostrar o trecho inteiro e literal, nunca cortado, com nome, partido-UF da época,
Casa, data e temas, e os links para a fonte oficial, para a página da citação e para compartilhar.
Trecho longo MUST caber diminuindo a letra.

#### Scenario: Trecho de 400 caracteres numa tela pequena
- **WHEN** um trecho de 400 caracteres é mostrado numa tela de 360×640
- **THEN** o texto aparece inteiro, sem reticências e sem rolagem

### Requirement: Tempo de cada story
O avanço automático SHALL esperar um tempo proporcional ao tamanho do trecho: 4 segundos mais 1 segundo
a cada 15 caracteres. O visitante MUST poder pausar segurando a tela ou pela tecla espaço.

#### Scenario: Trecho de 150 caracteres
- **WHEN** um trecho de 150 caracteres é mostrado
- **THEN** o leitor avança sozinho depois de 14 segundos

#### Scenario: Pausa
- **WHEN** o visitante segura o dedo na tela
- **THEN** a barra de progresso para e só continua quando ele solta

### Requirement: Navegação no leitor
O leitor SHALL voltar com toque no terço esquerdo ou seta para a esquerda, avançar com toque no resto
da tela ou seta para a direita, e fechar com deslizar para baixo, botão fechar ou Esc. Ao fechar, o
foco MUST voltar à rodinha que abriu o leitor.

#### Scenario: Fechar pelo teclado
- **WHEN** o visitante aperta Esc com o leitor aberto
- **THEN** o leitor fecha e o foco volta à rodinha

### Requirement: Movimento reduzido
Com a preferência do sistema por movimento reduzido, o leitor MUST NOT avançar sozinho: só avança pelo
toque ou pelo teclado.

#### Scenario: Movimento reduzido ligado
- **GIVEN** o sistema pede movimento reduzido
- **WHEN** o visitante abre uma rodinha e não toca em nada por 60 segundos
- **THEN** a mesma fala continua na tela

### Requirement: O que conta como visto
Uma citação SHALL passar a vista neste navegador quando: ficar 2 segundos no leitor; o cartão dela no
feed ficar 2 segundos com pelo menos 60% visível; ou a página dela for aberta.

#### Scenario: Leitura rolando o feed
- **WHEN** o visitante para 2 segundos com o cartão de uma citação nova na tela e depois recarrega o feed
- **THEN** essa citação não conta mais como novidade

#### Scenario: Passou rápido nos stories
- **GIVEN** um parlamentar com 19 falas novas
- **WHEN** o visitante passa as 4 primeiras antes de 2 segundos cada e fecha o leitor
- **THEN** a rodinha continua com 19 falas novas

#### Scenario: Viu com calma nos stories
- **GIVEN** um parlamentar com 19 falas novas
- **WHEN** o visitante deixa as 4 primeiras pelo menos 2 segundos cada e fecha o leitor
- **THEN** a rodinha passa a mostrar 15 falas novas
- **AND** ao tocar nela de novo, o leitor começa pela quinta

#### Scenario: Rolou rápido no feed
- **WHEN** o visitante rola o feed sem parar 2 segundos em nenhum cartão
- **THEN** nenhuma citação passa a vista

### Requirement: Rever as já vistas
A ação "Rever" SHALL abrir no mesmo leitor as citações vistas da janela de novidades, da mais
recente para a mais antiga, sem mudar o que conta como visto.

#### Scenario: Rever depois de ficar em dia
- **GIVEN** o visitante está em dia
- **WHEN** toca em "Rever"
- **THEN** o leitor abre com as citações da janela já vistas

### Requirement: Vistas só no navegador
A lista de vistas MUST ficar só no navegador do visitante, com no máximo 500 citações (as mais antigas
saem), e MUST NOT ser enviada ao servidor. Sem armazenamento disponível, a faixa SHALL funcionar
tratando todas as citações da janela de novidades como novas.

#### Scenario: Aba anônima com armazenamento bloqueado
- **WHEN** o visitante abre o feed sem acesso ao armazenamento do navegador
- **THEN** a faixa mostra todas as citações da janela de novidades e o feed funciona normalmente

#### Scenario: Nada vai ao servidor
- **WHEN** o visitante vê dez stories
- **THEN** nenhum pedido ao servidor leva a lista de vistas nem diz se uma citação já tinha sido vista
- **AND** os únicos pedidos são as aberturas anônimas de citação, iguais às de qualquer página

### Requirement: Feed sem JavaScript
Sem JavaScript, a home MUST funcionar sem a faixa de novidades: os cartões aparecem e "Carregar mais"
funciona como link comum. A busca em `/busca` MUST funcionar sem JavaScript.

#### Scenario: JavaScript desligado
- **WHEN** a home é aberta com JavaScript desligado
- **THEN** os cartões e o link "Carregar mais" funcionam e não aparece faixa vazia
- **AND** a busca, os filtros e a paginação de `/busca` funcionam
