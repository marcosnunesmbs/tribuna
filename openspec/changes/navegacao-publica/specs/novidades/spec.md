# Spec Delta

## MODIFIED Requirements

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

### Requirement: Feed sem JavaScript
Sem JavaScript, a home MUST funcionar sem a faixa de novidades: os cartões aparecem e "Carregar mais"
funciona como link comum. A busca em `/busca` MUST funcionar sem JavaScript.

#### Scenario: JavaScript desligado
- **WHEN** a home é aberta com JavaScript desligado
- **THEN** os cartões e o link "Carregar mais" funcionam e não aparece faixa vazia
- **AND** a busca, os filtros e a paginação de `/busca` funcionam
