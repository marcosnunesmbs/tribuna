# Spec Delta

## Purpose

Fazer buscadores encontrarem e entenderem as páginas públicas do Tribuna: o que existe, qual é o
endereço oficial de cada conteúdo e quem disse o quê, quando e onde.

## ADDED Requirements

### Requirement: Sitemap
O sistema SHALL publicar `/sitemap.xml` com a página inicial, `/sobre`, toda citação publicada, toda
página de parlamentar com citação publicada e toda página de tema com citação publicada, cada uma
com a data da última alteração. Citações não publicadas MUST NOT aparecer.

#### Scenario: Citação publicada
- **GIVEN** uma citação publicada hoje
- **WHEN** um buscador lê o sitemap
- **THEN** o endereço `/citacao/{id}` aparece, com a data de hoje

#### Scenario: Citação retirada do feed
- **GIVEN** uma citação publicada que o admin descartou
- **WHEN** um buscador lê o sitemap
- **THEN** o endereço dela não aparece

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
A página inicial MUST declarar como canônico `/`, sem filtros nem paginação. Páginas do feed com
qualquer filtro, ou além da primeira página, MUST pedir para não serem indexadas, mas MUST permitir
que os links sejam seguidos.

#### Scenario: Feed filtrado
- **WHEN** um buscador abre `/?tema=saude&pagina=2`
- **THEN** a página pede "noindex, follow" e declara `/` como canônico

#### Scenario: Marca de origem no endereço
- **WHEN** um buscador abre `/citacao/c1?de=wa`
- **THEN** a página declara `/citacao/c1` como canônico
