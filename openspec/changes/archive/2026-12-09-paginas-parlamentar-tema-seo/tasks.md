# Tasks

## 1. Endereços e dados

- [x] 1.1 Mover `slugificar` para `lib/site.ts` e criar `urlParlamentar(casa, id, nome)` e `urlTema(slug)`; verificar com `npx tsc --noEmit` e que o cadastro de tema continua gerando o mesmo slug
- [x] 1.2 Criar em `lib/dados.ts` as consultas de parlamentar (inclusive inativo) com suas citações publicadas e de tema com suas citações publicadas; verificar com um script de terminal contra o `tribuna_teste` que as contagens batem com `SELECT COUNT(*)`

## 2. Página do parlamentar

- [x] 2.1 Criar `app/parlamentar/[casa]/[id]/page.tsx` com cabeçalho (foto, cargo, partido-UF, contagem, temas mais citados), filtro por tema, lista com `Card` e paginação de 20; verificar abrindo uma página real no navegador
- [x] 2.2 Redirecionar endereço sem nome ou com nome errado para o canônico e responder 404 sem citação publicada; verificar com `curl -I` nos três casos (certo, nome errado, sem citações)
- [x] 2.3 Adicionar `generateMetadata` e `opengraph-image.tsx` da página; verificar o PNG em `/parlamentar/.../opengraph-image` e as meta tags no HTML

## 3. Página do tema

- [x] 3.1 Criar `app/tema/[slug]/page.tsx` com nome, tipo, descrição, ementa e link, contagens, filtro por Casa, lista e paginação; verificar no navegador com um tema e um projeto
- [x] 3.2 Responder 404 para tema inexistente ou sem citação publicada e manter página de tema desativado com histórico; verificar com `curl -I`
- [x] 3.3 Adicionar `generateMetadata` e `opengraph-image.tsx` do tema; verificar o PNG e as meta tags

## 4. Ligações no cartão

- [x] 4.1 Em `app/Card.tsx`, nome e foto levam à página do parlamentar e os selos de tema à página do tema; verificar clicando no feed

## 5. SEO

- [x] 5.1 Criar `app/sitemap.ts` (início, sobre, citações, parlamentares e temas com citação publicada, com última alteração) e anunciar no `app/robots.ts`; verificar em `/sitemap.xml` que uma citação descartada não aparece
- [x] 5.2 Criar componente `JsonLd` com escape de `<` e usar `Quotation` na citação, `Person` no parlamentar e `CollectionPage` no tema; verificar o HTML gerado e validar um exemplo no validador de schema.org
- [x] 5.3 Em `app/page.tsx`, canônico `/` e `noindex, follow` com filtro ou página > 1; verificar as meta tags de `/` e de `/?tema=x&pagina=2`

## 6. Documentação e integração

- [x] 6.1 Atualizar `CLAUDE.md` (rotas novas, sitemap, JSON-LD) e `README.md`; verificar que os comandos citados existem
- [x] 6.2 Rodar `npx tsc --noEmit`, `npm test` e `npm run build` sem erros

## Workflow follow-up

- Arquivar a change depois da revisão (`openspec archive paginas-parlamentar-tema-seo`).
- Enviar `/sitemap.xml` ao Google Search Console depois do deploy.
