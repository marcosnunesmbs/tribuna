# Spec Delta

## MODIFIED Requirements

### Requirement: Sitemap
O sistema SHALL publicar `/sitemap.xml` com a página inicial, `/sobre`, `/parlamentares`, `/temas`,
`/projetos`, toda citação publicada, toda página de parlamentar, de tema, de partido e de estado com citação
publicada, toda página de projeto acompanhado e de suas votações nominais, cada uma com a data da última
alteração. Citações não publicadas e projetos não acompanhados MUST NOT aparecer. `/busca` MUST NOT aparecer.

#### Scenario: Citação publicada
- **GIVEN** uma citação publicada hoje
- **WHEN** um buscador lê o sitemap
- **THEN** o endereço `/citacao/{id}` aparece, com a data de hoje

#### Scenario: Citação retirada do feed
- **GIVEN** uma citação publicada que o admin descartou
- **WHEN** um buscador lê o sitemap
- **THEN** o endereço dela não aparece

#### Scenario: Páginas de índice
- **WHEN** um buscador lê o sitemap
- **THEN** encontra `/parlamentares` e `/temas`, com a data da citação publicada mais recente

#### Scenario: Projeto acompanhado
- **GIVEN** a PLP 10/2026 acompanhada, com uma votação nominal ontem
- **WHEN** um buscador lê o sitemap
- **THEN** encontra `/projeto/plp-10-2026` e a página da votação, com a data de ontem

## ADDED Requirements

### Requirement: Dados estruturados do projeto
A página do projeto MUST trazer uma `Legislation` com o nome (sigla, número e ano), o apelido como nome
alternativo, a ementa como descrição, a data de apresentação, a Casa como autora institucional e o link
oficial.

#### Scenario: Validador
- **WHEN** um validador lê `/projeto/plp-10-2026`
- **THEN** encontra uma `Legislation` com o nome "PLP 10/2026" e a ementa oficial
