# seo Specification

## Purpose

Fazer buscadores encontrarem e entenderem as páginas públicas do Tribuna: o que existe, qual é o
endereço oficial de cada conteúdo e quem disse o quê, quando e onde.

## Requirements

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

### Requirement: robots anuncia o sitemap
O `robots.txt` MUST indicar o endereço absoluto do sitemap e continuar bloqueando `/admin`.

#### Scenario: Leitura do robots
- **WHEN** um buscador lê `/robots.txt`
- **THEN** encontra a linha do sitemap com o endereço público do site e `/admin` como não permitido

### Requirement: Dados estruturados da citação
A página de cada citação MUST trazer dados estruturados schema.org do tipo `Quotation` com o texto
literal, a pessoa que falou (nome, cargo, partido), a data da fala, a Casa e o link da fonte oficial.

#### Scenario: Leitura por buscador
- **WHEN** um validador de dados estruturados lê `/citacao/{id}`
- **THEN** encontra uma `Quotation` cujo texto é exatamente o trecho publicado e cujo autor é o parlamentar

### Requirement: Dados estruturados das páginas de parlamentar e tema
A página de parlamentar MUST trazer uma `Person` (nome, cargo, partido, foto, link para a página
oficial da Casa); a de tema MUST trazer uma `CollectionPage` com o nome e a descrição do tema.

#### Scenario: Página de parlamentar
- **WHEN** um validador lê a página de um deputado
- **THEN** encontra uma `Person` com o nome, a foto oficial e o cargo de deputado federal

### Requirement: Endereço canônico e indexação do feed
A página inicial MUST declarar como canônico `/`, sem parâmetros. A home com mais citações carregadas
(`?mostrar`) MUST pedir para não ser indexada, mas MUST permitir que os links sejam seguidos. `/busca`
MUST declarar `/busca` como canônico e pedir sempre "noindex, follow" (o conteúdo dela já está na
home, nas citações e nos perfis). `/parlamentares` com filtro MUST pedir "noindex, follow" e declarar `/parlamentares` como
canônico.

#### Scenario: Home com mais citações
- **WHEN** um buscador abre `/?mostrar=15`
- **THEN** a página pede "noindex, follow" e declara `/` como canônico

#### Scenario: Feed filtrado
- **WHEN** um buscador abre `/?tema=saude&pagina=2`
- **THEN** é redirecionado para `/busca?tema=saude&pagina=2`
- **AND** essa página pede "noindex, follow" e declara `/busca` como canônico

#### Scenario: Lista de parlamentares filtrada
- **WHEN** um buscador abre `/parlamentares?casa=senado`
- **THEN** a página pede "noindex, follow" e declara `/parlamentares` como canônico

#### Scenario: Marca de origem no endereço
- **WHEN** um buscador abre `/citacao/c1?de=wa`
- **THEN** a página declara `/citacao/c1` como canônico

### Requirement: Dados estruturados do projeto
A página do projeto MUST trazer uma `Legislation` com o nome (sigla, número e ano), o apelido como nome
alternativo, a ementa como descrição, a data de apresentação, a Casa como autora institucional e o link
oficial.

#### Scenario: Validador
- **WHEN** um validador lê `/projeto/plp-10-2026`
- **THEN** encontra uma `Legislation` com o nome "PLP 10/2026" e a ementa oficial
