# Spec Delta

## MODIFIED Requirements

### Requirement: Filtros do feed
A página `/busca` MUST permitir filtrar as citações publicadas por texto livre, parlamentar, tema,
Casa, partido, UF e intervalo de datas, combinando todos os filtros informados, e mostrar os
resultados na própria página. Os filtros SHALL ficar na URL para que o resultado possa ser
compartilhado. A home MUST NOT ter busca nem filtros.

#### Scenario: Busca ignora acentos e maiúsculas
- GIVEN uma citação publicada com o trecho "educação pública"
- WHEN o visitante busca "EDUCACAO"
- THEN a citação aparece no resultado

#### Scenario: A busca considera trecho, contexto e nome
- GIVEN uma citação cujo parlamentar se chama "Fulana de Tal"
- WHEN o visitante busca "fulana"
- THEN as citações dessa parlamentar aparecem

#### Scenario: Filtro por parlamentar mostra cabeçalho
- GIVEN o filtro de parlamentar está ativo
- WHEN os resultados da busca são exibidos
- THEN aparece um cabeçalho com a foto oficial, o nome, partido-UF e o cargo (deputado ou senador)

#### Scenario: Filtro por UF
- **GIVEN** citações publicadas de parlamentares do DF e de SP
- **WHEN** o visitante escolhe a UF "DF · Distrito Federal"
- **THEN** só aparecem as citações de parlamentares do DF
- **AND** a lista de UFs oferece apenas as que têm citação publicada

#### Scenario: Só temas ativos no filtro
- GIVEN um tema desativado
- WHEN o visitante abre a lista de temas do filtro
- THEN o tema desativado não aparece como opção

#### Scenario: Busca sem filtro
- **WHEN** o visitante abre `/busca` sem nenhum filtro
- **THEN** vê o formulário com o campo de texto em destaque e, abaixo, as citações mais recentes

#### Scenario: Busca sem resultado
- **WHEN** os filtros não encontram nenhuma citação
- **THEN** a página diz que nada foi encontrado e oferece limpar os filtros

### Requirement: Paginação
O sistema MUST paginar os resultados de `/busca` em 20 citações por página, preservando os filtros
entre páginas.

#### Scenario: Página além do fim
- GIVEN a busca filtrada tem 2 páginas
- WHEN o visitante pede a página 9
- THEN o sistema mostra a última página existente

## ADDED Requirements

### Requirement: Home com carregar mais
A home MUST mostrar as citações publicadas da mais recente para a mais antiga, começando com 5. Um
botão "Carregar mais" SHALL acrescentar as 5 seguintes abaixo das que já estão na tela, sem voltar ao
topo, até acabarem as citações. O número carregado MUST ficar no endereço (`/?mostrar=N`) e o botão
MUST funcionar como link comum sem JavaScript.

#### Scenario: Primeira visita
- **GIVEN** 12 citações publicadas
- **WHEN** o visitante abre `/`
- **THEN** aparecem as 5 mais recentes e o botão "Carregar mais"

#### Scenario: Carregar mais
- **GIVEN** a home mostra 5 citações e o visitante rolou até o fim
- **WHEN** ele toca em "Carregar mais"
- **THEN** as citações 6 a 10 aparecem abaixo das 5 primeiras, sem a página voltar ao topo
- **AND** o foco do teclado vai para a primeira citação nova

#### Scenario: Fim da lista
- **GIVEN** 12 citações publicadas e a home mostrando 10
- **WHEN** o visitante toca em "Carregar mais"
- **THEN** aparecem as 12 e no lugar do botão aparece um aviso de que não há mais citações

#### Scenario: Valor fora do limite
- **WHEN** alguém abre `/?mostrar=abc` ou `/?mostrar=-3`
- **THEN** a home mostra as 5 primeiras

### Requirement: Endereços antigos da home
Endereços da home com filtros de busca MUST redirecionar permanentemente para `/busca` com os mesmos
filtros. `/?pagina=N` sem filtros MUST redirecionar para a home mostrando as mesmas citações que
aquela página tinha até o fim dela.

#### Scenario: Busca compartilhada antes da mudança
- **WHEN** alguém abre `/?q=saude&pagina=2`
- **THEN** é redirecionado (308) para `/busca?q=saude&pagina=2`

#### Scenario: Página antiga sem filtro
- **WHEN** alguém abre `/?pagina=2`
- **THEN** é redirecionado (308) para `/?mostrar=40`
