# pagina-tema Specification

## Purpose

Dar a cada tema ou projeto de lei acompanhado uma página pública e indexável com todas as citações
publicadas sobre ele, de qualquer parlamentar.

## Requirements

### Requirement: Endereço da página do tema
O sistema SHALL servir a página do tema em `/tema/{identificador do tema}`.

#### Scenario: Tema existente
- **WHEN** o visitante abre `/tema/saude`
- **THEN** a página do tema Saúde é exibida

### Requirement: Conteúdo da página do tema
A página MUST mostrar nome, tipo (tema ou projeto de lei), descrição, ementa e link oficial quando
houver, quantidade de citações publicadas, quantidade de parlamentares que falaram sobre ele e a
lista de citações publicadas, da mais recente para a mais antiga, paginada em 20, com filtro por Casa.

#### Scenario: Projeto de lei
- **GIVEN** um tema do tipo projeto com ementa e link
- **WHEN** o visitante abre a página
- **THEN** aparecem a ementa e o link para a página oficial do projeto

#### Scenario: Filtrar por Casa
- **WHEN** o visitante escolhe Senado na página do tema
- **THEN** só as citações de senadores aparecem, e o endereço guarda a escolha

### Requirement: Página de tema sem citações
Tema inexistente ou sem nenhuma citação publicada MUST responder 404. Tema desativado com citações
publicadas MUST continuar com página.

#### Scenario: Tema desativado com histórico
- **GIVEN** o tema "Reforma X" desativado, com 4 citações publicadas
- **WHEN** alguém abre a página dele
- **THEN** a página aparece com as 4 citações

#### Scenario: Tema novo sem citações
- **GIVEN** um tema recém-criado sem citação publicada
- **WHEN** alguém abre a página dele
- **THEN** o sistema responde 404

### Requirement: Metadados e imagem da página do tema
A página MUST ter título com o nome do tema, descrição com a quantidade de citações e de
parlamentares, endereço canônico e imagem de compartilhamento 1200×630 com o nome do tema e as
contagens.

#### Scenario: Link do tema colado numa rede
- **WHEN** o link de `/tema/saude` é colado numa rede social
- **THEN** a prévia mostra "Saúde", as contagens e a imagem do tema
