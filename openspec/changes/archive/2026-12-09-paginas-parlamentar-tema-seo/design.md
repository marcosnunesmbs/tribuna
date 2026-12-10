# Design

## Context

- O feed carrega todas as citações publicadas de uma vez (`carregar()` em `lib/dados.ts`) e filtra
  em memória (`lib/filtros.ts`). O volume é pequeno (dezenas a poucas centenas).
- Cada citação já traz `casa`, `parlamentarId` (id oficial), nome, partido, UF e os slugs dos temas.
- Imagens de compartilhamento já são geradas com `next/og` (`lib/og.tsx`: fontes, `Faixa`, `Marca`,
  `fotoEmbutida`), e os metadados usam `metadataBase` com `SITE_URL` (`lib/site.ts`).
- Já existe um `slugificar` em `app/admin/acoes.ts` (sem acentos, minúsculas, hífens).

## Goals / Non-Goals

**Goals:**
- Páginas de parlamentar e tema como entradas de busca, reaproveitando o `Card` e o padrão visual do feed.
- Sitemap e dados estruturados gerados a partir do banco a cada pedido (sem passo de build).

**Non-Goals:**
- Paginação no banco (continua em memória enquanto o volume for pequeno).
- Página para parlamentar ou tema sem citação publicada.
- Listagens "todos os parlamentares" / "todos os temas" (podem vir depois).

## Decisions

- **Endereço do parlamentar: `/parlamentar/[casa]/[id]` com segmento `"{id}-{slug}"`.** A página lê
  o número do início do segmento; se o segmento não for exatamente `{id}-{slug atual}`, `permanentRedirect`
  para o endereço certo. Alternativa considerada: só o nome (`/parlamentar/tabata-amaral`). Rejeitada:
  nomes repetem entre Casas e mudam; o id oficial é estável.
- **Funções de endereço em `lib/site.ts`** (`urlParlamentar(casa, id, nome)`, `urlTema(slug)`), usadas
  no `Card`, no sitemap e nas páginas. `slugificar` sai de `acoes.ts` para `lib/site.ts`.
- **Dados:** novas funções em `lib/dados.ts`: `citacoesDoParlamentar(casa, id)` e `citacoesDoTema(slug)`
  com consulta direta por `WHERE` (não carregar tudo), mais o parlamentar/tema em si (inclusive
  inativos, para manter histórico). Contagens (temas do parlamentar, parlamentares do tema) calculadas
  sobre o resultado.
- **Lista e filtros das páginas:** reaproveitam `Card`, paginação de 20 e `filtrar()` com os campos
  `tema` (página do parlamentar) e `casa` (página do tema), via parâmetros na URL.
- **Imagens:** `opengraph-image.tsx` em cada rota nova, com os componentes de `lib/og.tsx`. Parlamentar:
  foto grande, nome, cargo, partido-UF, "N citações". Tema: nome, tipo, "N citações · M parlamentares".
- **Sitemap:** `app/sitemap.ts` (convenção do Next) com uma consulta que traz citações publicadas e
  `decidido_em` (data da última alteração), agrupando parlamentares e temas a partir delas. `robots.ts`
  ganha `sitemap: ${URL_SITE}/sitemap.xml`.
- **Dados estruturados:** componente `JsonLd` que escreve `<script type="application/ld+json">` com
  `JSON.stringify(...).replace(/</g, '\\u003c')` (evita fechar a tag com texto da fala). `Quotation`:
  `text`, `creator` (Person com `jobTitle`, `affiliation` partido), `dateCreated`, `isBasedOn` (link
  oficial), `url`. Person aponta `sameAs` para a página oficial da Casa
  (`camara.leg.br/deputados/{id}`, `www25.senado.leg.br/web/senadores/senador/-/perfil/{id}`).
- **Indexação do feed:** `generateMetadata` em `app/page.tsx`: com filtro ou `pagina>1`,
  `robots: { index: false, follow: true }`; sempre `alternates.canonical: '/'`.

## Risks / Trade-offs

- [Volume cresce e consultas por página ficam lentas] → as consultas novas já filtram no banco; o feed
  geral é o que precisaria de paginação no banco no futuro.
- [Parlamentar muda de nome e links antigos circulam] → redirecionamento permanente pelo id.
- [Texto da fala com `</script>` quebrar o JSON-LD] → escape de `<` no JSON.
- [Sitemap grande demais] → limite do protocolo é 50 mil endereços; longe disso. Se chegar perto,
  dividir com `generateSitemaps`.

## Migration Plan

Sem migração de banco. Depois do deploy, enviar `/sitemap.xml` no Google Search Console. Os
endereços antigos `/?parlamentar=` e `/?tema=` continuam funcionando (viram não indexados).
