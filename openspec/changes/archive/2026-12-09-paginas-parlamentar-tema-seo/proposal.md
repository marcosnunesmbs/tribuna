# Proposal

## Why

Hoje o único jeito de ver as falas de um parlamentar ou de um tema é o filtro do feed
(`/?parlamentar=`, `/?tema=`), que buscadores tratam como variação da página inicial e quase não
indexam. Não há sitemap nem dados estruturados: o Google só encontra uma citação se seguir um link
até ela. Quem procura "o que a deputada X disse sobre saúde" não chega ao Tribuna.

## What Changes

- Página própria de cada parlamentar, com endereço estável pelo id oficial e o nome no caminho
  (`/parlamentar/camara/204534-tabata-amaral`), cabeçalho com foto, cargo, partido-UF, contagem
  de citações, temas mais citados e a lista de citações publicadas.
- Página própria de cada tema (`/tema/saude`), com nome, descrição, ementa e link (projetos),
  contagem de citações e de parlamentares e a lista de citações publicadas.
- Imagem de compartilhamento própria para cada uma dessas páginas.
- Nome do parlamentar e selos de tema no cartão da citação passam a levar a essas páginas; o filtro
  do feed continua existindo para combinações.
- `sitemap.xml` com citações publicadas, páginas de parlamentar, páginas de tema e `/sobre`,
  anunciado no `robots.txt`.
- Dados estruturados (schema.org) em citações, parlamentares e temas.
- Endereço canônico do feed sem filtros nem paginação; páginas filtradas não são indexadas.

## Capabilities

### New Capabilities
- `pagina-parlamentar`: página pública de um parlamentar com o histórico de citações publicadas.
- `pagina-tema`: página pública de um tema ou projeto de lei com as citações publicadas sobre ele.
- `seo`: sitemap, dados estruturados e regras de indexação das páginas públicas.

### Modified Capabilities
- `feed-publico`: o cartão da citação passa a ligar nome e temas às novas páginas; páginas do feed
  com filtro deixam de ser indexadas.

## Impact

- Novas rotas em `app/parlamentar/[casa]/[id]/`, `app/tema/[slug]/`, `app/sitemap.ts`.
- `lib/dados.ts`: consultas por parlamentar e por tema (e contagens); `lib/site.ts`: montagem dos
  endereços das novas páginas.
- `app/Card.tsx` (links), `app/page.tsx` (metadados do feed), `app/robots.ts` (sitemap),
  `app/citacao/[id]/page.tsx` (dados estruturados).
- Sem alteração no banco.
