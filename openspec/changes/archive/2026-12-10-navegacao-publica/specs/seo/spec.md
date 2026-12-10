# Spec Delta

## MODIFIED Requirements

### Requirement: Sitemap
O sistema SHALL publicar `/sitemap.xml` com a página inicial, `/sobre`, `/parlamentares`, `/temas`,
toda citação publicada, toda página de parlamentar, de tema, de partido e de estado com citação
publicada, cada uma com a data da última alteração. Citações não publicadas MUST NOT aparecer.
`/busca` MUST NOT aparecer.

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
