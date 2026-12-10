# Tasks

## 1. Menu público

- [x] 1.1 Extrair de `app/admin/NavAdmin.tsx` o ícone e os itens de barra/dock para `app/componentes/menu.tsx` e usar no `NavAdmin`; verificar que `/admin` continua igual no celular e no computador (dock, contador da fila, item ativo)
- [x] 1.2 Criar `app/componentes/NavPublica.tsx` (Início, Busca, Pessoas, Temas; seção ativa por prefixo; `null` em `/admin`) e ligá-lo no cabeçalho de `app/layout.tsx`, com `max-md:has-[#nav-publica-movel]:pb-16` no `body`; verificar em 360 px e em tela larga que o item certo acende em `/`, `/citacao/…`, `/parlamentar/…`, `/tema/…` e que `/admin` mostra só o menu do painel

## 2. Home e busca

- [x] 2.1 Criar `app/busca/page.tsx` com o formulário, o cabeçalho do parlamentar filtrado, a lista e a `Paginacao` de hoje apontando para `/busca`, foco no campo sem filtro, estado vazio com "Limpar filtros" e metadados canônico `/busca` + "noindex, follow"; verificar busca "EDUCACAO", filtro por UF e página 9 com 2 páginas
- [x] 2.2 Reescrever `app/page.tsx`: novidades no topo, 5 citações + link "Carregar mais" (`?mostrar=N`, `scroll={false}`), aviso de fim, `mostrar` inválido vira 5, "noindex, follow" com `?mostrar`; verificar com JS (não volta ao topo, faixa não reinicia) e sem JS (link comum)
- [x] 2.3 Componente de cliente que leva o foco ao primeiro cartão novo depois de "Carregar mais" (âncora no cartão); verificar pelo teclado que o foco cai na citação 6
- [x] 2.4 Redirecionamentos 308 na home: qualquer campo de busca → `/busca` com os mesmos parâmetros; só `pagina=N` → `/?mostrar=N*20`; verificar `/?q=saude&pagina=2` e `/?pagina=2`

## 3. Pessoas e Temas

- [x] 3.1 Criar `lib/indices.mjs` (contagem por parlamentar e por tema a partir das citações publicadas; faixa de tamanho 0–3 em escala logarítmica) com `lib/indices.test.mjs` no `npm test`; verificar que os testes passam
- [x] 3.2 Criar `app/parlamentares/page.tsx`: cartões (Avatar, nome, partido-UF atual, Casa, "N citações") levando ao perfil, ordem alfabética, filtros GET `casa` e `uf` (UFs só as presentes), estado vazio com "Limpar filtros", "noindex, follow" com filtro; verificar com e sem JS e em 360 px
- [x] 3.3 Criar `app/temas/page.tsx`: nuvem dos temas ativos com citação, 4 classes de tamanho escritas por extenso, número ao lado, link para `/tema/{slug}`; verificar tema sem citação ausente e tema desativado ausente
- [x] 3.4 Acrescentar `/parlamentares` e `/temas` ao `app/sitemap.ts` com a data da citação publicada mais recente; verificar `/sitemap.xml` (e que `/busca` não aparece)

## 4. Documentação e conferência

- [x] 4.1 Atualizar `CLAUDE.md` (estrutura: menu público, `/busca`, `/parlamentares`, `/temas`, home com "Carregar mais") e a seção Scope de `openspec/specs/feed-publico/spec.md` quando arquivar; verificar que as rotas citadas existem
- [x] 4.2 Conferência geral: `npx tsc --noEmit`, `npm test` e build numa cópia isolada; tema claro e escuro, 360 px sem rolagem lateral, leitor de stories por cima da dock, menu de compartilhar do último cartão acima da dock

## Workflow follow-up

- Arquivar `stories-no-feed` antes de arquivar esta change (ela modifica a capability `novidades`).
- Arquivar esta change depois da revisão.
