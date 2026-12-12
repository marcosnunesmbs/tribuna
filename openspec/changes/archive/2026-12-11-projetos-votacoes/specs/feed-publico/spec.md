# Spec Delta

## MODIFIED Requirements

### Requirement: Só citações publicadas
O sistema MUST mostrar no feed e nas páginas públicas apenas citações com status publicada, da
mais recente para a mais antiga pela data da fala. O feed da home MUST também mostrar os resultados de
votação publicados, intercalados com as citações pela data e hora da votação; resultados pendentes ou
descartados MUST NOT aparecer.

#### Scenario: Citação pendente não aparece
- GIVEN uma citação com status pendente
- WHEN o visitante abre o feed
- THEN a citação não aparece na lista

#### Scenario: Página de citação não publicada
- GIVEN uma citação pendente ou descartada com id `c1`
- WHEN o visitante abre `/citacao/c1`
- THEN o sistema responde "não encontrado" (404)

#### Scenario: Resultado publicado no feed
- **GIVEN** uma citação de ontem e um resultado publicado de uma votação de hoje
- **WHEN** o visitante abre a home
- **THEN** o resultado aparece antes da citação

### Requirement: Home com carregar mais
A home MUST mostrar as publicações (citações publicadas e resultados de votação publicados) da mais recente
para a mais antiga, começando com 5. Um botão "Carregar mais" SHALL acrescentar as 5 seguintes abaixo das que
já estão na tela, sem voltar ao topo, até acabarem as publicações. O número carregado MUST ficar no endereço
(`/?mostrar=N`) e o botão MUST funcionar como link comum sem JavaScript.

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

#### Scenario: Resultado conta como publicação
- **GIVEN** 4 citações publicadas e 2 resultados publicados
- **WHEN** o visitante abre `/`
- **THEN** aparecem as 5 publicações mais recentes, misturando citações e resultados, e o botão "Carregar mais"
