# Tasks

## 1. Banco

- [x] 1.1 Criar em `db/esquema.sql` as tabelas `projetos`, `projeto_temas`, `votacoes`, `votos`, `orientacoes`, `resultados` e `coletas_votacoes` (design, decisão 1) com índices `(votacao_id)` e `(casa, parlamentar_id)`; verificar rodando `npm run banco` duas vezes (a segunda não muda nada) e conferindo com `SHOW CREATE TABLE`
- [x] 1.2 Incluir `votacoes`, `votos`, `orientacoes`, `resultados` e `coletas_votacoes` em `TABELAS_RESET` (sem `projetos`), fazer o reset também pegar `GET_LOCK('tribuna_votacoes')` e mostrar as novas contagens na janela do reset; verificar com uma coleta rodando (reset recusado) e sem coleta (tabelas zeradas, `projetos` intacta); atualizar a seção do reset no `CLAUDE.md`

## 2. Regras puras

- [x] 2.1 Criar `scripts/votacoes.mjs` com `normalizarVoto` (Câmara e Senado: Sim, Não, Abstenção, Obstrução, Artigo 17, MIS, NCom, LP, AP, LS, P-NRV, Presidente, Votou) e `placar`; testes em `scripts/votacoes.test.mjs` incluídos no `npm test`; verificar com `npm test`
- [x] 2.2 Adicionar `classificar(descricao, casa)` com testes usando frases reais das duas Casas (principal, destaque, procedimento, redação final, a classificar), incluindo "Aprovada, em primeiro turno, a Proposta de Emenda…" e "Votação nominal do Requerimento… calendário especial"; verificar com `npm test`
- [x] 2.3 Adicionar `projetoCitado(descricao)`, `turno(descricao)`, `quorum(sigla, casa)`, `slugProjeto` e o inverso `lerSlug` (com o 308 para maiúsculas), com testes do caso apensado (descrição citando outra PEC); verificar com `npm test`
- [x] 2.4 Adicionar `partidosDaOrientacao(bancada, blocos)` (partido, federação "Fdr A-B-C", bloco pela composição, Governo/Oposição/Maioria/Minoria sem partido; vazio = "liberou") e `seguiuOrientacao`; verificar com `npm test`
- [x] 2.5 Adicionar `tituloResultado` (Casa + verbo pelo resultado + apelido ou sigla/número + turno) e, em `lib/compartilhar.mjs`, os textos do resultado por rede com a forma curta do X; testes nos dois arquivos; verificar com `npm test`

## 3. Coleta

- [x] 3.1 `scripts/votacoes-camara.mjs`: listar votações do Plenário no período, detalhe, votos, orientações, `/blocos` e `/deputados` em exercício (memória 1 h), convertendo para o formato comum do design; verificar com uma chamada de terminal para 10/12/2026 que devolve a votação da PEC em 1º turno com 513 parlamentares (476 votos + 37 ausentes)
- [x] 3.2 `scripts/votacoes-senado.mjs`: `/votacao` no período e `/processo` para apelido e situação, no mesmo formato; placar contado quando os totais vêm nulos; verificar com a sessão de 10/12/2026 (66 Sim, 8 Não no 2º turno da PEC)
- [x] 3.3 `scripts/coleta-votacoes.mjs`: trava `tribuna_votacoes`, resolver projeto (ordem do design, decisão 3), gravar votação, votos e orientações em transação por votação (idempotente, respeitando `tipo_pelo_admin`), criar resultado pendente para votação principal de projeto acompanhado, registrar em `coletas_votacoes`; uma Casa com erro não para a outra; verificar rodando duas vezes o mesmo período (contagens iguais) e simulando erro no Senado
- [x] 3.4 Rotinas de pauta do dia (`na_pauta_em`) e de situação dos projetos acompanhados; verificar num dia de sessão que o projeto da pauta aparece marcado e que a situação de um projeto acompanhado é atualizada
- [x] 3.5 Terminal `npm run votacoes -- --de= --ate= [--casa=]` com cabeçalho de uso; verificar coletando os últimos 7 dias
- [x] 3.6 Agendador em `lib/robo.ts` (decisão 6): 10 min com sessão em andamento, 23h repasse de 3 dias, 7h pauta, 6h situação, com configuração própria desligada por padrão; verificar com `AGENDADOR` ligado num servidor de teste que a coleta roda enquanto uma execução do robô de falas está em andamento
- [x] 3.7 Atualizar o `CLAUDE.md` (seção do robô e da API de cada Casa: endpoints de votação, apensação, códigos do Senado, ausentes) e `docs/ESPECIFICACAO.md`; verificar lendo as seções

## 4. Painel do admin

- [x] 4.1 Aba "Votações" em `/admin/robo` (`?aba=votacoes`): histórico de `coletas_votacoes`, botão "Coletar agora" (até 30 dias) e configuração do agendamento; toasts em `lib/avisos.ts` com `revalidatePath`; verificar coletando 7 dias pelo painel em `127.0.0.1:3100`
- [x] 4.2 `/admin/projetos`: descobertos pela coleta (com número de votações e marca "Revisar" quando o projeto citado diverge do prefixo), acompanhar/desacompanhar, apelido, resumo, temas, correção do tipo e da votação principal; item no menu do painel; verificar marcando um projeto e conferindo que a correção sobrevive a uma nova coleta
- [x] 4.3 Fila de resultados em `/admin/projetos` (publicar, editar título, descartar, retirar do feed) e contador de pendentes junto ao das citações; verificar que um resultado pendente não aparece no feed e aparece depois de publicado

## 5. Páginas públicas

- [x] 5.1 Tokens de cor dos votos em `app/globals.css` nos dois temas e componente `BarraPlacar` (barra com quórum e números escritos); verificar nos temas claro e escuro
- [x] 5.2 `urlProjeto`/`urlVotacao` em `lib/site.ts`; rota `/projeto/[slug]` com cabeçalho (capa nas cores das Casas), resumo rotulado, ementa, linha do tempo, resultado por Casa, "Todas as votações" (procedimentos recolhidos), "O que disseram", `loading.tsx` e 404 para não acompanhado; verificar com a PEC 26/2026 acompanhada e com um projeto não acompanhado (404)
- [x] 5.3 Rota `/projeto/[slug]/votacao/[id]` com `Explorador.tsx` (hemiciclo por voto e por partido, tabela por partido com orientação e "seguiu", visão "Por deputado/Por senador" com `Avatar`, filtros de voto, partido, UF e nome sem acento, estado no endereço) e `loading.tsx`; verificar os números da PEC 26/2026 contra a API e o filtro PL + SP
- [x] 5.4 `/projetos` com abas Em votação, Votados e Todos, filtros de Casa, tipo e tema, item "Projetos" no menu lateral e no dock, e projetos na página do tema; verificar no celular (dock com 6 itens sem cortar rótulos) e no computador
- [x] 5.5 Aba "Votos" no perfil (`?aba=votos`, primeira, fixa, temas no `RolagemLateral`), com orientação e "votou diferente do partido"; ajustar o esqueleto do perfil; verificar com um parlamentar acompanhado que votou na PEC 26/2026
- [x] 5.6 Atualizar o `CLAUDE.md` (estrutura: rotas novas, explorador, cores dos votos, aba Votos) e verificar lendo a seção

## 6. Resultado no feed e compartilhar

- [x] 6.1 `carregar()` devolve publicações mistas (citação e resultado publicado) ordenadas pela data; `?mostrar=N` conta publicações; busca, stories, tema, partido e UF continuam só com citações; testes da ordenação e do corte; verificar com `npm test` e na home
- [x] 6.2 `CardResultado.tsx` no feed (Casa, data e hora, título, `BarraPlacar`, três maiores partidos, "Ver quem votou", `Compartilhar` com os textos do resultado); verificar na home com um resultado publicado entre citações
- [x] 6.3 `imagemDoResultado` em `lib/og.tsx` (1200×630 e 1080×1080), `opengraph-image` da votação e rota do quadrado com `Content-Disposition`; verificar abrindo as duas imagens e colando o link num validador de prévia

## 7. SEO e estatísticas

- [x] 7.1 Sitemap com `/projetos`, projetos acompanhados e votações nominais deles; `Legislation` no `JsonLd.tsx` da página do projeto; verificar lendo `/sitemap.xml` e o JSON-LD da página
- [x] 7.2 `ContarAbertura` nas páginas do projeto e da votação (alvos `projeto` e `votacao` em `lib/estatisticas.mjs`, com testes) e as novas linhas no painel de estatísticas; verificar com `npm test` e uma abertura real contada uma vez por aba

## 8. Integração

- [x] 8.1 Build isolado em `%TEMP%\tribuna-build` (`npx next build`) sem erros e `npm test` verde; percorrer em `127.0.0.1:3100` o caminho coleta → acompanhar → resultado pendente → publicar → feed → página do projeto → explorador → perfil; verificar que nada aparece em público antes da aprovação

## 9. Votos só do texto final e temas pela IA

- [x] 9.1 Coleta grava votos e orientações só de principal, redação final e a classificar (`TIPOS_COM_VOTOS`); correção do admin busca ou apaga os votos; páginas mostram "Ver quem votou" e o sitemap lista só votações com votos; apagar os votos já guardados das outras
- [x] 9.2 `scripts/projetos-ia.mjs` (prompt, esquema, conferência, palavras-chave; testado) e `perguntar` com esquema próprio; colunas `ia_*` em `projetos` e `projeto_id` em `uso_ia`
- [x] 9.3 Etapa de classificação no fim das rotinas de votações e pauta, e botão "Classificar com IA" no painel do projeto
- [x] 9.4 Painel: temas sugeridos marcados, tema novo editável com "criar e vincular ao aprovar"; ao salvar acompanhado, cria o tema e liga

## 10. Fala ligada ao projeto

- [x] 10.1 Tabela `citacao_projetos` (origem ia, texto, admin; no reset); prompt e esquema da seleção com os projetos acompanhados (até 30); conferência aceita citação só com projeto; vínculo por texto (`mencionaProjeto`) também sem IA; testes
- [x] 10.2 Fila do admin com os projetos da citação (tirar e pôr); cartão público com a etiqueta do projeto; "O que disseram" pelo vínculo gravado
- [x] 10.3 Ao acompanhar um projeto, ligar por texto as citações que já existem

- [x] 10.4 Ação do admin "Vincular citações publicadas" (aba Citações de `/admin/projetos`): IA em lotes, só acrescenta, marca conferidas, lista com "Desfazer"

## Workflow follow-up

- Revisar com o usuário e arquivar a change quando a implementação estiver aceita.
