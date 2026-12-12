# navegacao Specification

## Purpose

Dar ao visitante caminhos fixos pelo site público (ler, buscar, escolher um parlamentar, escolher um
tema) e as páginas de índice de parlamentares e de temas que esses caminhos abrem.

## Requirements

### Requirement: Menu público fixo
Toda página pública SHALL ter um menu com Início (`/`), Busca (`/busca`), Projetos (`/projetos`), Pessoas
(`/parlamentares`), Partidos (`/partidos`) e Temas (`/temas`). Em tela estreita o menu MUST ficar fixo embaixo
da tela, com ícone e rótulo curto; em tela larga MUST aparecer na coluna da esquerda, junto com Sobre. O
conteúdo MUST NOT ficar escondido atrás do menu fixo.

#### Scenario: Celular
- **WHEN** o visitante abre a home num celular
- **THEN** vê o menu fixo embaixo com Início, Busca, Projetos, Pessoas, Partidos e Temas
- **AND** o último cartão da página pode ser rolado até ficar acima do menu

#### Scenario: Computador
- **WHEN** o visitante abre a home numa tela larga
- **THEN** os itens aparecem na coluna da esquerda, com Projetos entre Busca e Pessoas, e não há barra fixa embaixo

#### Scenario: Item ativo em Projetos
- **WHEN** o visitante abre a página de um projeto
- **THEN** o item Projetos aparece como ativo no menu

### Requirement: Item ativo do menu
O item da seção atual MUST aparecer destacado e marcado como página atual para leitores de tela.
Início SHALL ser a seção da home e das páginas de citação; Pessoas, de `/parlamentares` e dos perfis
de parlamentar; Temas, de `/temas` e das páginas de tema; Busca, de `/busca`.

#### Scenario: Perfil aberto pela lista
- **WHEN** o visitante abre o perfil de um parlamentar
- **THEN** o item Pessoas aparece destacado

### Requirement: Menu fora do painel
As páginas do painel (`/admin`) MUST NOT mostrar o menu público.

#### Scenario: Admin no celular
- **WHEN** o admin abre `/admin` num celular
- **THEN** aparece só o menu do painel embaixo da tela

### Requirement: Lista de parlamentares
`/parlamentares` SHALL mostrar um cartão para cada parlamentar com citação publicada, em ordem
alfabética, com foto oficial (ou iniciais), nome, partido-UF atual, Casa e número de citações
publicadas. O cartão MUST levar ao perfil do parlamentar.

#### Scenario: Parlamentar com citações
- **GIVEN** a deputada fictícia Ana Lima (PXX-DF) tem 3 citações publicadas
- **WHEN** o visitante abre `/parlamentares`
- **THEN** aparece o cartão "Ana Lima", "PXX-DF", "Câmara", "3 citações", levando ao perfil dela

#### Scenario: Parlamentar sem citação publicada
- **GIVEN** um parlamentar ativo cujas citações estão todas pendentes
- **WHEN** o visitante abre `/parlamentares`
- **THEN** ele não aparece na lista

### Requirement: Filtro da lista de parlamentares
A lista de parlamentares MUST permitir filtrar por Casa e por UF, combinados, com os filtros no
endereço e funcionando sem JavaScript. As UFs oferecidas MUST ser só as que aparecem na lista.

#### Scenario: Só senadores de um estado
- **WHEN** o visitante escolhe Senado e UF "SP · São Paulo"
- **THEN** aparecem só os senadores de SP com citação publicada
- **AND** o endereço fica `/parlamentares?casa=senado&uf=SP`

#### Scenario: Filtro sem resultado
- **WHEN** a combinação escolhida não tem ninguém
- **THEN** a página diz que não há parlamentares com esses filtros e oferece limpar os filtros

### Requirement: Nuvem de temas
`/temas` SHALL mostrar os temas ativos com citação publicada, em ordem alfabética, cada um levando à
página do tema. O tamanho da letra MUST crescer com o número de citações, em poucos tamanhos fixos, e
o número de citações MUST aparecer ao lado do nome, para não depender só do tamanho.

#### Scenario: Tema com mais citações
- **GIVEN** o tema "Saúde" tem 40 citações publicadas e "Cultura" tem 2
- **WHEN** o visitante abre `/temas`
- **THEN** "Saúde" aparece em letra maior que "Cultura", com "40" ao lado

#### Scenario: Tema sem citação
- **GIVEN** um tema ativo sem nenhuma citação publicada
- **WHEN** o visitante abre `/temas`
- **THEN** o tema não aparece

#### Scenario: Tema desativado com histórico
- **GIVEN** um tema desativado que tem citações publicadas
- **WHEN** o visitante abre `/temas`
- **THEN** o tema não aparece na nuvem, mas a página dele continua no ar
