# Página de Partido e de Estado Specification

## Purpose

Reunir numa página pública e indexável as citações publicadas de um partido ou de um estado, para
quem quer acompanhar o que dizem os parlamentares de uma legenda ou da sua UF.

## Requirements

### Requirement: Endereços
O sistema SHALL ter uma página por partido em `/partido/{sigla}` e uma por estado em `/uf/{uf}`, com a
sigla e a UF em minúsculas. Endereço com maiúsculas MUST redirecionar permanentemente para a forma
oficial, mantendo os filtros.

#### Scenario: Sigla em maiúsculas
- **WHEN** alguém abre `/partido/PT?casa=camara`
- **THEN** o sistema redireciona permanentemente para `/partido/pt?casa=camara`

#### Scenario: UF
- **WHEN** alguém abre `/uf/df`
- **THEN** a página mostra "Distrito Federal" com a sigla DF

### Requirement: Partido e UF da época da fala
Cada citação MUST contar para o partido e a UF que o parlamentar tinha quando a fala foi coletada,
não para o cadastro atual.

#### Scenario: Parlamentar que trocou de partido
- **GIVEN** um deputado com 10 falas publicadas no partido A, que depois foi para o partido B
- **WHEN** alguém abre `/partido/a`
- **THEN** as 10 citações aparecem ali
- **AND** `/partido/b` só mostra as falas dele coletadas depois da troca

### Requirement: Conteúdo
A página MUST mostrar o tipo (Partido ou Estado), o nome (sigla do partido; nome do estado com a
UF), a quantidade de citações e de parlamentares, os parlamentares com foto, número de citações e
link para a página de cada um, um filtro por Casa e a lista de citações publicadas, da mais recente
para a mais antiga, paginada em 20, com os mesmos cartões do feed.

#### Scenario: Estado com duas Casas
- **GIVEN** 28 citações do DF, 25 da Câmara e 3 do Senado
- **WHEN** o visitante escolhe "Senado (3)"
- **THEN** só as 3 citações do Senado aparecem, e o endereço guarda a escolha

### Requirement: Sem citações
Partido ou estado sem citação publicada, ou inexistente, MUST responder "não encontrado" (404).

#### Scenario: UF sem citação
- **GIVEN** um senador de SP acompanhado, sem nenhuma citação publicada
- **WHEN** alguém abre `/uf/sp`
- **THEN** o sistema responde 404

### Requirement: Metadados e imagem
A página MUST ter título e descrição com o nome e as contagens, endereço canônico, dados
estruturados de coleção e imagem de compartilhamento 1200×630 com o nome e as contagens.

#### Scenario: Link do partido colado numa rede
- **WHEN** o link de `/partido/psb` é colado numa rede social
- **THEN** a prévia mostra "PSB" e as contagens

### Requirement: Contagem de aberturas
A abertura das páginas de partido e de estado SHALL ser contada nas estatísticas com as mesmas regras
das outras páginas públicas, e o painel SHALL listar os partidos e estados mais abertos, somando as
aberturas da página e das citações de cada um.

#### Scenario: Citação aberta
- **WHEN** alguém abre uma citação do PT-DF
- **THEN** a abertura também soma para o PT e para o DF no painel
