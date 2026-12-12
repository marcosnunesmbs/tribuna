# Proposta

## Why

O Tribuna mostra o que os parlamentares dizem, mas não como eles votam. Câmara e Senado publicam nos dados
abertos a votação nominal voto a voto (parlamentar, partido e UF da época), a orientação das bancadas (só a
Câmara) e a situação de cada proposição. Com isso dá para acompanhar PL, PLP e PEC no Plenário, mostrar o
resultado e deixar o visitante ver como votou cada partido e cada parlamentar, com link para a fonte oficial,
como já é feito com as falas. A proposta e as decisões de escopo foram discutidas e aceitas em 11/12/2026
(protótipo com dados reais da PEC 26/2026).

## What Changes

- Coleta das votações do Plenário das duas Casas, sem IA, em três rotinas no agendador que já existe: pauta
  do dia, votações (detalhe, votos e orientações) e situação dos projetos. Gravação idempotente pelo id
  oficial. Comissões ficam de fora.
- Resolução do projeto de cada votação (inclusive votação gravada sob um projeto apensado, como a PEC 26/2026
  registrada sob a PEC 287/2016) e junção das duas Casas pela numeração unificada (sigla, número, ano).
- Classificação de cada votação (principal, destaque/emenda, procedimento, redação final) por regras puras
  e testadas; o admin pode corrigir qual é a principal.
- Ausentes: o Senado já informa; na Câmara, cruzamento com os deputados em exercício no dia.
- Novas páginas públicas: `/projetos` (lista) e `/projeto/{sigla}-{numero}-{ano}` (resumo, linha do tempo nas
  duas Casas, resultado, todas as votações, "O que disseram") e uma página por votação com o explorador de
  votos: hemiciclo por voto ou por partido, tabela por partido com orientação, e a lista nominal de todos os
  parlamentares (foto, nome, partido, UF), agrupada pelo voto, com filtros de nome, partido e UF.
- Só projetos marcados como "acompanhar" pelo admin ganham página pública; a coleta guarda todos.
- Resumo do projeto: apelido (vem do Senado) e um resumo escrito ou aprovado pelo admin, rotulado como do
  Tribuna e separado da ementa oficial. Nada de placar ao vivo: "na pauta hoje" e resultado após a votação.
- Resultado no feed: quando uma votação principal de projeto acompanhado termina, entra pendente na fila do
  admin; só aparece no feed depois de aprovado. Cartão próprio no feed, imagem 1200×630 e quadrada para
  baixar com barra Sim/Não/Abstenção e linha do quórum, e textos por rede.
- Perfil do parlamentar ganha a aba "Votos", a primeira, fixa e separada das abas de tema; o perfil continua
  abrindo em "Todas".
- Menu público ganha "Projetos". Painel ganha `/admin/projetos` e a aba "Votações" em `/admin/robo`.
- Sitemap, dados estruturados (`Legislation`) e estatísticas de abertura passam a incluir projetos.

## Capabilities

### New Capabilities

- `votacoes`: coleta das votações do Plenário da Câmara e do Senado (pauta, votações, votos, orientações,
  ausentes, situação), resolução do projeto, classificação da votação, agendamento e acompanhamento no painel.
- `pagina-projeto`: lista de projetos, página do projeto, página da votação com o explorador de votos, e a
  gestão do projeto pelo admin (acompanhar, apelido, resumo, temas, votação principal).
- `resultado-votacao`: resultado de votação como publicação, com fila de aprovação do admin, cartão no feed,
  imagem de compartilhamento e textos por rede.

### Modified Capabilities

- `navegacao`: o menu público ganha o item Projetos.
- `pagina-parlamentar`: o perfil ganha a aba Votos, primeira e separada das abas de tema.
- `feed-publico`: o feed passa a mostrar, além das citações publicadas, os resultados de votação publicados.
- `seo`: o sitemap inclui projetos acompanhados e suas votações; a página do projeto traz dados estruturados.
- `estatisticas`: aberturas da página do projeto e da votação passam a ser contadas.

## Impact

- Banco: tabelas novas `projetos`, `votacoes`, `votos`, `orientacoes` e `resultados` em `db/esquema.sql`;
  `resultados`, `votacoes`, `votos` e `orientacoes` entram em `TABELAS_RESET`; `projetos` fica (cadastro
  editado pelo admin), como `parlamentares` e `temas`.
- Scripts: `scripts/votacoes.mjs` (regras puras, testado), coletores da Câmara e do Senado, rotina no
  agendador de `lib/robo.ts` com trava própria; comando de terminal para coletar um período.
- App: rotas `/projetos`, `/projeto/[slug]`, `/projeto/[slug]/votacao/[id]` com `loading.tsx`; componentes do
  explorador; cartão de resultado no feed; aba Votos no perfil; item no menu; `/admin/projetos`; aba no robô;
  imagens `next/og`; `urlProjeto`/`urlVotacao` em `lib/site.ts`.
- APIs externas: dados abertos da Câmara (`/votacoes`, `/votacoes/{id}/votos`, `/orientacoes`, `/proposicoes`,
  `/eventos/{id}/pauta`, `/deputados`, `/blocos`) e do Senado (`/votacao`, `/processo`, `/plenario/agenda/dia`).
  Sem custo de IA.
