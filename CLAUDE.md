# Tribuna

Feed público de falas de parlamentares: citação literal e link para a fonte oficial.
Projeto independente, sem fins lucrativos. Nome provisório.

Responda e escreva textos de interface em português do Brasil. Nomes no código também em português.

## Comandos

    npm install
    npm run banco         # cria tabelas e aplica alterações (db/esquema.sql + ALTERACOES), idempotente
    npm run migrar        # carga inicial a partir de data/*.json (não duplica)
    npm run dev           # http://localhost:3000
    npm run importar      # coleta + seleção, últimos 30 dias; `-- 7 --motor=gemini --limite=10`
    npm run votacoes      # votações do Plenário, últimos 3 dias; `-- --de=AAAA-MM-DD --ate=… --casa=camara`, `--pauta`, `--situacao`
    npm test              # testes do importador
    npm run build
    docker compose up -d --build   # site em contêiner (sem o MySQL); variáveis no .env, ver docker-compose.yml

## Estrutura

- Moldura (`app/componentes/Moldura.tsx`, no `app/layout.tsx`), no estilo Bluesky/X: no computador, menu à
  esquerda (`MenuLateral` em `NavPublica.tsx`; só ícones entre `md` e `lg`), coluna central de 600 px com
  bordas e cabeçalho fixo com a marca no meio, e a partir de `xl` a coluna da direita (`ColunaDireita.tsx`:
  busca e temas em alta dos últimos 30 dias, `temasEmAlta` em `lib/indices.mjs`). No celular: cabeçalho
  fixo (Sobre, marca, tema) e `dock` embaixo (`#nav-publica-movel`, o `body` reserva `pb-16`), sem rodapé: o aviso
  de independência e o cadeado do painel (`Cadeado.tsx`) ficam no pé do menu lateral e, no celular, só no fim de `/sobre`.
  `SubirTopo.tsx`: botão de voltar ao topo. Faixas com rolagem lateral (stories, abas de tema do perfil) usam
  `RolagemLateral.tsx`: degradê na borda que tem mais conteúdo e, só com mouse (`pointer-fine:`), uma seta
  pequena; ao abrir, traz para a vista o item com `aria-current`. Em `/admin` a `Moldura` só repassa: a moldura do painel (mesmo
  estilo, coluna de 760 px, sem coluna da direita, `MenuAdmin`/`DockAdmin` em `NavAdmin.tsx`) fica em
  `app/admin/layout.tsx`, que sabe se há login. Menu vertical comum: `MenuVertical` em `menu.tsx`.
  Parlamentares no painel: filtros nome/partido/UF/Casa (`lib/filtro-parlamentares.mjs`, testado); partido ou
  UF sozinhos já listam todos em exercício (listas das Casas guardadas 1 h em memória). Listas de
  citações ficam encostadas nas bordas (`-mx-4 border-t`), o `Card` é um post com linha embaixo. Perfil do
  parlamentar com capa na cor da Casa e abas por tema. `carregar()` usa `cache` do React (a coluna da
  direita e a página dividem a consulta). Peças comuns com o menu do painel em `app/componentes/menu.tsx`.
- `app/`: Next.js (App Router). `/` feed (novidades + 5 citações; "Carregar mais" é link `?mostrar=N` com
  `scroll={false}`, foco na primeira nova por `FocoAoCarregar`; `/?q=…` e outros filtros redirecionam 308 para
  `/busca`, `/?pagina=N` para `/?mostrar=N*20`), `/busca` (formulário e filtros, 20 por página, sempre
  noindex; texto por palavras em `lib/busca.mjs`, testado: primeiro as que têm a busca na citação, marcadas com
  `Marcado`; as que só têm no parágrafo vêm depois, com um recorte dele no `Card`), `/parlamentares` (quem tem citação publicada, filtro `casa`/`partido`/`uf`), `/partidos` (logo
  redonda e sigla dos partidos com citação publicada, pela filiação da fala; `contarPorPartido`) e `/temas` (nuvem, 4 tamanhos;
  contagens puras em `lib/indices.mjs`), `/citacao/[id]`, `/sobre`,
  `/projetos` e `/projeto/...` (ver Votações do Plenário),
  `/parlamentar/[casa]/[id]` (segmento `{id oficial}-{nome}`: só o id decide; nome errado ou ausente
  redireciona com 308), `/tema/[slug]`, `/partido/[sigla]` e `/uf/[uf]` (as duas em `app/_grupo/`, pelo
  partido/UF atual do cadastro; maiúsculas redirecionam com 308). Sem citação publicada, as duas dão 404; desativados com
  histórico continuam com página. Endereços montados só por `urlParlamentar`/`urlTema`/`urlPartido`/`urlUf` (`lib/site.ts`); nomes dos
  estados em `lib/ufs.ts`.
  Lista e paginação reaproveitam `Card` e `app/componentes/Paginacao.tsx`.
- Skeleton screens: um `loading.tsx` por rota (feed, busca, citação, perfil, tema, partido, UF, listas e
  painel), montados com as peças de `app/componentes/Esqueletos.tsx` (mesmas medidas do `Card` e do perfil;
  larguras fixas, nunca aleatórias). A coluna da direita fica num `Suspense` próprio no `app/layout.tsx`.
  Mudar só os parâmetros da mesma rota (`?mostrar`, abas, filtros) não mostra o esqueleto: a tela atual
  fica até a nova chegar. Exceção: o "Carregar mais" do feed (`CarregarMais.tsx`, `useLinkStatus` + portal)
  mostra "Carregando…" no botão e dois cartões-esqueleto abaixo da lista; e as abas do `/admin/robo`
  (`Abas.tsx`: spinner na aba clicada e `AbaEsqueleto` no lugar do conteúdo, por `data-carregando` +
  `group-has-*`). Mudou o desenho de uma página?
  Ajuste o esqueleto dela.
- Novidades (stories) no topo da home: `app/componentes/stories/`. O servidor
  manda as publicadas cuja fala é dos últimos `stories_dias` dias (configuração do painel, 1 a 365, padrão 14; `montar.ts`, pela
  data da fala em dias de calendário de Brasília, não pela publicação: com 1, hoje e ontem; até 200) e passa a mesma janela ao navegador;
  o navegador cruza com a lista de vistas e mostra uma rodinha por parlamentar (`Novidades.tsx`) ou
  "Você está em dia · Rever". Leitor em `<dialog>` (`Leitor.tsx`): tempo de 4 s + 1 s a cada 15
  caracteres, toque/segurar/arrastar, setas/espaço/Esc, `#stories` no histórico (voltar fecha), sem
  avanço com movimento reduzido, letra encolhe até caber (nunca corta). Vistas só no `localStorage`
  (`tribuna:vistos`, até 500; `app/componentes/vistos.tsx`): 2 s no leitor, cartão 60% visível por
  2 s (`ObservarVisto` no `Card`) ou página da citação aberta. Regras puras em `lib/vistos.mjs` (testadas).
- SEO: `app/sitemap.ts` (do banco a cada pedido: início, sobre, `/parlamentares`, `/temas`, citações
  publicadas, parlamentares e temas com citação publicada; nunca `/busca`), anunciado em `app/robots.ts`.
  Dados estruturados em `app/componentes/JsonLd.tsx` (`Quotation`, `Person`, `CollectionPage`; escapa `<`).
  A home declara `/` como canônico e pede `noindex, follow` com `?mostrar`; `/parlamentares` com filtro também.
- Visual: Tailwind 4 + daisyUI 5 (componentes `btn`, `card`, `alert`, `toast`...). Temas `claro` e
  `escuro` em `app/globals.css`: `primary` = verde Câmara, `secondary` = azul Senado. Usar as cores
  do tema (`bg-base-100`, `badge-primary`...), nunca cor fixa. Fontes Source Sans 3 (texto) e
  Source Serif 4 (citações), via `next/font` em `app/layout.tsx`. Escolha do visitante só no `localStorage` (`app/componentes/SeletorTema.tsx`).
  Classes de cor montadas por variável (`bg-${x}`) não são geradas: escreva a classe inteira.
- Tailwind fixado em 4.3.3: a partir da 4.3.4 o `@tailwindcss/node` exige `magic-string` só-ESM,
  que o Turbopack do Next 16.5 não carrega. Só suba junto com o Next e rode `npm run build`.
- Toasts do painel: a ação redireciona com `comAviso(url, código)`; textos em `lib/avisos.ts`. Antes do
  `redirect`, sempre `revalidatePath`: sem ele, do segundo clique em diante o roteador reaproveita a tela
  guardada do mesmo endereço `?aviso=` e a página não mostra a mudança.
  Botão de formulário com carregamento: `app/componentes/BotaoEnviar.tsx`.
- Marca: `app/componentes/Simbolo.tsx` (púlpito-balão, um desenho só para site, favicon e imagens;
  `SimboloCompacto` no favicon). Imagens geradas com `next/og` (`lib/og.tsx`, fontes em `assets/fontes`):
  `app/icon.tsx`, `app/apple-icon.tsx`, `app/opengraph-image.tsx`, cartão de cada citação em
  `app/citacao/[id]/opengraph-image.tsx` (citação inteira, nunca cortada), um para cada parlamentar e
  tema (`opengraph-image.tsx` nas rotas deles) e `/marca/*.png` para perfis.
  Meta tags: base em `app/layout.tsx`; `SITE_URL` define os links absolutos (`lib/site.ts`).
- PWA (instalável): manifesto em `app/manifest.ts`, ícones 192/512/maskable em `app/icones/[arquivo]/route.tsx`,
  `appleWebApp` no `app/layout.tsx`. Service worker à mão em `public/sw.js` (sem `next-pwa`/Serwist, que
  exigem webpack), registrado por `RegistrarSW.tsx` só em produção (no dev ele remove o que tiver ficado de um `npm start` no mesmo endereço, que serviria JavaScript antigo); `/sw.js` sai sem cache (`next.config.ts`).
  `/_next/static` e `/icones`: do aparelho primeiro. Páginas: rede primeiro, últimas 50 guardadas para abrir
  sem internet; sem cópia, `public/offline.html` (tudo embutido). `/admin` e `/api` nunca no cache.
  Mudou a lógica do `sw.js`? Suba `VERSAO`. Sem notificações push: exigiriam guardar inscrição de cada aparelho.
- Compartilhar: `app/componentes/Compartilhar.tsx` (no `Card`): menu `<details>` com links comuns
  (WhatsApp, Telegram, X, Bluesky, Facebook), Copiar link e Baixar imagem; no celular com
  `navigator.share`, abre o nativo. Nenhum script de rede social. Textos e links em `lib/compartilhar.mjs`
  (puro, testado em `lib/compartilhar.test.mjs`): o trecho vai inteiro ou não vai, nunca cortado.
  X (280, link = 23) e Bluesky (300, link inteiro) caem na forma curta "Nome (PART-UF) na Casa, data:"
  quando não cabe; Facebook só o link. Todo link leva `?de=` (wa, tg, x, bs, fb, nt, cp); o canônico
  fica sem. `aoCompartilhar(canal)` é o gancho para estatísticas (vazio por enquanto).
  Cartão da citação em `imagemDaCitacao` (`lib/og.tsx`): 1200×630 e o quadrado 1080×1080 para baixar
  (`app/citacao/[id]/quadrado/route.tsx`, `Content-Disposition`), cor da Casa, endereço impresso,
  `Cache-Control` de 1 h (`CACHE_IMAGEM`).
  Botão também na página do projeto, da votação e do parlamentar (`linksDaPagina`/`linksDoResultado`; "Baixar
  imagem" = `opengraph-image` da página ou o `quadrado` da votação). Página com `openGraph` próprio no
  `generateMetadata` precisa de `opengraph-image.tsx` na rota, senão sai sem imagem na prévia.
- Estatísticas (só admin, `/admin/estatisticas`): tabela `estatisticas_diarias`, só totais por
  (dia de Brasília, evento, página, alvo, canal); nunca IP, user-agent, cookie nem horário.
  Eventos: `abertura` (citação, parlamentar `casa:id_oficial`, tema `slug`, partido `sigla`, UF, projeto, votação),
  `compartilhamento` (rede do botão, `imagem`; citação e votação) e `previa` (robô da rede buscando o card, contado em `app/citacao/[id]/opengraph-image.tsx`).
  O navegador envia por `sendBeacon` para `app/api/evento/route.ts` (`ContarAbertura`, `aoCompartilhar`);
  origem pela marca `?de=` ou pelo referrer, mapeado no navegador para um rótulo; o leitor de stories
  conta com a origem `stories` aos 2 s (uma vez por aba, mesma chave da página). Regras puras em
  `lib/estatisticas.mjs` (testadas); gravação e freio em memória (1/min por IP+chave, IP nunca gravado)
  em `lib/contagem.ts`. Não contam: robôs, alvo não publicado, recarregar na mesma aba (`sessionStorage`)
  e o navegador do admin (cookie `tribuna_nao_contar`, gravado no login, renovado pelo painel uma vez
  por sessão em `app/admin/nao-contar/route.ts` e apagado no logout).
- Logo do partido: acervo próprio em `public/partidos/{sigla em minúsculas, sem acento}.svg|png|webp`
  (`lib/partidos.ts`, `app/componentes/LogoPartido.tsx`); sem arquivo, o símbolo do Tribuna. Aparece na
  página do partido e no perfil do parlamentar. Câmara e Senado não têm logos utilizáveis. Fonte de cada
  arquivo em `docs/logos-partidos.md`.
- Foto do parlamentar: `app/componentes/Avatar.tsx`, URL oficial montada por casa + id oficial, servida
  pelo otimizador do Next (hosts liberados em `next.config.ts`); sem foto, mostra as iniciais.
- `app/admin/`: painel (fila, temas, parlamentares). Ações em `app/admin/acoes.ts`; toda página
  e toda ação chama `exigirAdmin()` (`lib/admin.ts`). Login: senha única em `ADMIN_SENHA`.
- `lib/dados.ts`: única porta de acesso aos dados no app (MySQL via `mysql2`, `DATABASE_URL`).
  `lib/filtros.ts`: filtros do feed.
- Dados só no MySQL; esquema em `db/esquema.sql`. Citação tem `status` (pendente, publicada,
  descartada). O feed só mostra publicadas. O importador não mexe em citação já decidida.
- Robô (coleta + seleção), mesmo código no terminal e no site:
  - A coleta confere partido e UF de cada parlamentar ativo na API da Casa (`/deputados/{id}`,
    `/senador/{id}.json`) e atualiza se mudou (o nome fica como cadastrado). Falha aí só gera aviso.
    Cada fala grava `falas.partido`/`uf` na primeira gravação (filiação da época, nunca reescrita); as
    consultas usam `COALESCE(f.partido, p.partido)`. Cartão, feed e páginas de partido/UF seguem a fala;
    a página do parlamentar mostra o cadastro atual.
  - `scripts/coleta.mjs`: grava falas (APIs das Casas). `scripts/selecao.mjs`: escolhe trecho das falas
    com `analisada_em` NULL. `scripts/ia.mjs`: motores (palavras-chave, gemini, openrouter, claude, agy).
    `scripts/execucao.mjs`: uma execução = coleta + seleção, registrada em `execucoes`, trava `GET_LOCK`
    (uma por vez entre processos), configuração em `configuracoes` (chave `robo`).
  - Análise em paralelo (`paralelo`, 1 a `PARALELO_MAX`=5, no painel ou `--paralelo=`): N trabalhadores
    puxam falas de uma fila única; só a espera pela IA é paralela, as gravações passam uma de cada vez
    (`emSerie`), porque a conexão é uma só e tem transação.
  - A execução só analisa falas novas. "Reanalisar" no painel devolve à seleção as falas de um período
    (`marcarParaReanalise`), menos as de citação já decidida.
    "Analisar agora" (`analisarPendentes`, `semColeta`) roda só a seleção das falas que aguardam análise, até o
    limite; fica no histórico como manual com `dias = 0` ("só análise").
  - Execução avulsa (`origem = 'avulsa'`, `execucoes.filtros` JSON): parlamentares e/ou temas ativos e período
    de/até (até 365 dias), com motor/modelo/limite/paralelo só dela. Regras puras em `scripts/avulsa.mjs`
    (testado): `validarFiltros`, `condicaoElegiveis` (nunca fala com citação em qualquer status; "analisada sem
    citação" só entra com filtro de tema), `estimarCusto` (caracteres/4 + 300 de saída por fala). Coleta só com
    parlamentar no filtro (`coletar` com `parlamentarIds`, `de`, `ate`). Com tema, o prompt e a conferência
    levam só esses temas (`temasDoPrompt`). Prévia obrigatória no painel (`previaAvulsa`, só leitura; o
    "Executar" só libera enquanto o formulário for igual ao da prévia, `ExecucaoAvulsa.tsx`). A prévia é
    chamada direto, fora do envio do formulário: ação de formulário no React 19 reseta os campos no fim.
    Terminal: `npm run importar -- --parlamentar=camara:204534 --tema=saude --de=AAAA-MM-DD --ate=AAAA-MM-DD [--previa]`.
    Langfuse: tag `avulsa` e metadados `filtroParlamentares`, `filtroTemas`, `periodo`.
  - Modelos sugeridos no painel (`listarModelos`): `agy models`, lista pública do OpenRouter (só com
    saída estruturada), API do Gemini (com chave) e apelidos fixos do Claude Code (sem comando de lista).
  - Custo da IA: `perguntar` devolve `{ resposta, uso }`; `analisar` chama `aoUsar(uso)` a cada pergunta
    (inclusive a segunda tentativa) e cada chamada vira uma linha em `uso_ia` (`scripts/uso-ia.mjs`, via
    `emSerie`; falha só gera aviso). Origem do custo, nessa ordem: `api` (OpenRouter `usage.cost`, Claude
    Code `total_cost_usd`), `manual` (preço do admin em `precos_ia`, US$/milhão), `tabela` (catálogo
    público do OpenRouter, `google/<modelo>` para o Gemini, com faixa de prompt longo), `sem_preco`.
    O preço usado fica congelado na linha; salvar preço manual recalcula só as `sem_preco`/`manual`.
    Cálculo puro em `scripts/custo.mjs` (testado). Catálogo em memória por 1 h (`catalogoOpenrouter`).
    "Testar motor" grava com `teste = TRUE`. Painel: seção "Custo da IA" em `/admin/robo` (`?custo=7|30|90|tudo`).
    Antigravity não informa uso; palavras-chave não grava nada.
  - Rastreio no Langfuse (opcional, SDK JS v6, exige Node 22+): liga só com `LANGFUSE_PUBLIC_KEY`,
    `LANGFUSE_SECRET_KEY` e `LANGFUSE_BASE_URL`; sem elas, nada é enviado. `scripts/rastreio.mjs` sobe o
    OpenTelemetry (`LangfuseSpanProcessor`, sem detectar host/processo), chamado em `instrumentation.ts` e
    em `importar.mjs` (que encerra no fim, processo curto). Um trace `analisar-fala` por fala analisada com
    IA (raiz em `ROOT_CONTEXT`, fora dos spans do Next): `chain` com geração `escolher-trecho` por tentativa
    (modelo, uso, custo igual ao de `uso_ia`) e guardrail `conferir-literal`. Sessão `execucao-<id>`; tags
    = motor e origem (`terminal`/`manual`/`agendada`, a mesma de `execucoes`, ou `teste` no "Testar motor", que descarrega na hora).
    Entrada/saída do trace em `scripts/rastreio-formato.mjs` (puro, testado). Palavras-chave não gera trace.
    Fora da análise de falas, `perguntaRastreada` (`scripts/rastreio-ia.mjs`): trace `classificar-projeto` (geração
    `sugerir-temas`, um por projeto, sessão `classificacao-<hora>`, tags motor, `projetos` e a origem) e
    `vincular-citacoes` (geração `ligar-projetos`, um por lote, sessão `vinculo-<hora>`). `npm run votacoes` liga o rastreio.
  - `scripts/importar.mjs`: terminal. `lib/robo.ts`: disparo manual, teste de motor e agendador
    (ligado em `instrumentation.ts`, confere a cada minuto). Painel em `/admin/robo`, em abas por `?aba=`
    (executar, avulsa, motor, agendamento, custo, historico; cada aba só carrega o que mostra, e as ações
    voltam para a aba de origem). `salvarRobo` grava só a parte da aba (`secao` = motor ou agendamento).
  - Esses módulos recebem a conexão pronta e não importam `conexao.mjs` (o `new URL(..., import.meta.url)`
    dele faria o bundler do Next tratar `.env.local` como arquivo).
  - Claude Code: `claude -p` com prompt pela entrada padrão, `--tools ''`, resposta em `structured_output`.
    Antigravity: `agy -p=<texto>` exige o texto na linha de comando (limite do Windows), então a fala vai
    em `entrada.md` numa pasta temporária vazia; resposta em `structured_output`. CLIs só com
    `NODE_ENV` diferente de production ou `IA_CLI=1`.
- Votações do Plenário (área Projetos; specs `votacoes`, `pagina-projeto` e `resultado-votacao` em `openspec/specs/`):
  - `scripts/votacoes.mjs` (puro, testado): `normalizarVoto`, `placar`, `classificar` (principal, destaque,
    procedimento, redação final, a classificar; regras por frases reais), `projetoCitado`, `turno`, `quorum`
    (PEC 308/49, PLP 257/41), `slugProjeto`/`lerSlug`, `partidosDaOrientacao`, `tituloResultado` (sem IA),
    `rotinaDaVez` (agendador). Formato comum das duas Casas: `VotacaoColetada`.
  - `scripts/votacoes-camara.mjs` e `scripts/votacoes-senado.mjs`: busca e conversão (HTTP comum em
    `scripts/http.mjs`). `scripts/coleta-votacoes.mjs`: grava em transação por votação (idempotente; refaz
    votos e orientações; `tipo_pelo_admin` impede sobrescrever o tipo), cria o projeto com dados das duas Casas
    (apelido vem do Senado), resultado pendente para votação principal de projeto acompanhado (uma vez),
    histórico em `coletas_votacoes` (rotinas `votacoes`, `pauta`, `situacao`), trava `GET_LOCK('tribuna_votacoes')`
    (nunca espera a do robô de falas). Uma Casa com erro não para a outra. Horários em Brasília (`SET time_zone`).
  - Só projetos de mérito (`TIPOS_PROJETO`: PL, PLP, PEC, PDL, MPV, PLN, PLS); votação sem projeto fica de fora.
    Projeto: o citado na descrição vale mais que o registrado (apensação); as outras votações do mesmo dia
    sob o mesmo registro e sem projeto citado seguem para o citado (`seguirApensacao`), com `revisar`.
  - Votos e orientações só de `TIPOS_COM_VOTOS` (principal, redação final, a classificar; `guardaVotos`): destaques
    e procedimentos ficam só com descrição e placar (as APIs não dizem o que o destaque mantém ou suprime). Só
    essas têm explorador, "Ver quem votou" (`VotacaoPublica.comVotos`) e entrada no sitemap; as outras nominais
    levam ao site oficial e a página delas é noindex. Admin muda o tipo para um com votos: `recoletarVotacao`
    busca na Casa (fica no projeto em que estava); para um sem votos: apaga os dela.
  - Temas do projeto pela IA: etapa no fim das rotinas `votacoes` e `pauta` (`scripts/classificar-projetos.mjs`,
    até 20 com `classificado_em` nulo, motor e modelo do robô de falas; botão "Classificar" no painel do projeto).
    Prompt, esquema (`perguntar(..., esquema)`; `paraGemini` converte), conferência e palavras-chave em
    `scripts/projetos-ia.mjs` (testado). Sugestão em `projetos.ia_*`, custo em `uso_ia.projeto_id`. Temas
    sugeridos vêm marcados no formulário; tema novo (nome, descrição, palavras-chave editáveis) só é criado, ativo,
    e ligado quando o admin salva o projeto como acompanhado com "Criar este tema" marcado; desmarcado = recusado.
    Página do tema existe também com só projeto acompanhado (sem citação).
  - Fala ligada ao projeto: a seleção recebe os projetos acompanhados (`carregarProjetosAcompanhados`, até
    `MAX_PROJETOS_PROMPT` = 30 no prompt, só sem filtro de tema; identificador = `slugProjeto`, com apelido, resumo
    e ementa cortada) e responde `projetos` (`ESQUEMA_RESPOSTA`); citação vale com tema ou com projeto. Vínculo em
    `citacao_projetos` (origem `ia`, `texto` por `mencionaProjeto` mesmo com palavras-chave, `admin` pela fila,
    onde dá para tirar ou pôr). Salvar projeto acompanhado liga por texto as citações existentes
    (`ligarCitacoesPorTexto`). Cartão mostra a etiqueta do projeto (só acompanhado); "O que disseram" usa o vínculo.
  - "Vincular citações publicadas" (aba Citações de `/admin/projetos`): `scripts/vincular-projetos.mjs` (testado), IA do
    robô em lotes de 10 (trecho + parágrafo), regra mais estrita que a da seleção (número, apelido ou ponto específico),
    só acrescenta (origem `ia`), marca `citacoes.projetos_conferidos_em` (não paga de novo, salvo "conferir de novo").
    Segundo plano em `lib/vinculos.ts` (`GET_LOCK('tribuna_vinculo')`, estado em `configuracoes` chave `vinculo`);
    a aba lista os vínculos feitos, cada um com "Desfazer".
  - `lib/votacoes.ts`: disparo em segundo plano, configuração (`configuracoes`, chave `votacoes`, agendamento
    desligado por padrão) e `verificarAgendaVotacoes`, chamada no mesmo minuto do agendador do robô: 6h
    situação dos acompanhados, 7h pauta do dia (`na_pauta_em`), 23h repasse de 3 dias, e a cada 10 min a
    coleta de hoje quando há sessão deliberativa em andamento (as APIs são consultadas no máximo a cada 10 min).
  - Painel: `/admin/projetos` (abas Resultados e Projetos; acompanhar, apelido, resumo, temas, corrigir tipo da
    votação) e aba "Votações" em `/admin/robo` (coleta manual, pauta, situação, agendamento, histórico).
    Novidades no painel: etiqueta e filtro "Novidades" para projeto nunca aberto (`visto_em` nulo), votação coletada
    depois da última visita (`votacoes.criada_em`) ou situação que mudou (`situacao_mudou_em`); abrir o projeto no
    painel marca como visto (`marcarProjetoVisto`). Essas três datas são UTC (`UTC_TIMESTAMP`), as outras em Brasília.
    Passar a acompanhar lê a situação nas Casas na hora (`atualizarSituacaoAgora`).
  - Páginas públicas, só de projeto com `acompanhar` (senão 404): `/projetos` (abas Em votação = na pauta hoje
    ou votação principal nos últimos 7 dias, Votados, Todos; filtros Casa/tipo/tema; `CartaoProjeto`),
    `/projeto/[slug]` (`pec-26-2026`; maiúsculas redirecionam; `carregar.ts` com os textos comuns: `tituloVotacao`,
    `quando`...; "O que disseram" = citações com `mencionaProjeto` ou tema do tipo projeto ligado) e
    `/projeto/[slug]/votacao/[casa]-[id oficial]` com o explorador (`app/componentes/votacoes/Explorador.tsx`):
    hemiciclo por voto ou por partido, tabela por partido (orientação e "seguiu" = % dos presentes que votaram
    como a bancada orientou Sim/Não), lista por deputado/senador (link só para quem tem perfil, ou seja,
    citação publicada); filtros voto/partido/UF/nome sem acento no endereço (`?ver=&voto=&partido=&uf=&q=`,
    `history.replaceState`). Regras puras em `lib/explorador.mjs` (testado). Simbólica e secreta: só o resultado.
    Itens "Projetos" no menu e na dock (6 itens) e seção de projetos na página do tema.
  - Cores dos votos: `--voto-sim/nao/abs/outro/ausente` nos dois temas de `app/globals.css` (classes
    `bg-voto-*`/`fill-voto-*`), nunca as cores das Casas; `BarraPlacar` (Sim | Abst. | Outros | Ausentes | Não,
    linha do quórum, números sempre escritos).
  - Feed misto (só a home): `carregarFeed()` = citações + `carregarResultadosPublicados()` (resultado publicado de
    projeto acompanhado, com as 3 maiores bancadas); mistura, corte e `?mostrar` em `lib/feed.mjs` (testado; no
    empate de data o resultado vem antes). `carregar()` continua só com citações (stories, busca, tema, partido, UF).
    Cartão: `app/componentes/votacoes/CardResultado.tsx`, com `Compartilhar` (`pagina="votacao"`, textos de
    `linksDoResultado`). Imagens: `imagemDoResultado` (`lib/og.tsx`) em `opengraph-image` e `quadrado` da votação
    (título publicado pelo admin ou, sem ele, `tituloVotacao`; dados em `dadosDaImagem`, `carregar.ts`).
  - SEO e estatísticas: sitemap com `/projetos`, projetos acompanhados e votações nominais (`mapaDosProjetos`);
    `Legislation` (`legislacao` em `JsonLd.tsx`) na página do projeto. `ContarAbertura` com `projeto` (alvo
    `pec-26-2026`) e `votacao` (alvo `camara-2119881-412`); compartilhar conta para `citacao`, `votacao`, `projeto` e
    `parlamentar` (`PAGINAS_COMPARTILHAR`); painel com "Projetos mais abertos" (página + votações) e "Votações mais abertas".
  - Perfil: aba "Votos" (`?aba=votos`, `votosDoParlamentar`), fixa à esquerda das abas de tema, depois de "Mandato"; votos
    nas votações principais de projetos acompanhados, com a orientação do partido da época e "votou diferente do
    partido" (só com orientação Sim/Não e voto presente).
- Aba "Mandato" do perfil (`?aba=mandato`, spec `mandato-parlamentar`), fixa antes de "Votos": dados oficiais do ano
  (presença, atividade, cota, verba/pessoal, emendas, comissões e cargos, frentes, recursos) + "No Tribuna" (sempre ao
  vivo). Leitura pura em `lib/mandato.mjs` (testada com `lib/fixtures/`, nomes fictícios): cada seção à parte, o que não
  casar vai para `falhas` e some da aba, nunca número parcial. Rede, trava por parlamentar e cache em `lib/mandato.ts`
  (`dadosDoMandato`): busca só ao abrir a aba, cópia de 12 h em `parlamentares.mandato` (JSON) + `mandato_em`
  (Brasília, calculado no Node), tempo-limite de 8 s; Casa falhou = cópia antiga com a data ou aviso com o link oficial.
  `Suspense` com `MandatoEsqueleto`. Nunca guardar CPF, nome civil, nascimento, endereço, e-mail, chefe de gabinete.
- `scripts/extrair.mjs`: funções puras (trecho, temas, sessão, prompt, conferência literal).
  `scripts/conexao.mjs`: conexão dos scripts de terminal (carrega `.env.local`).
- `data/parlamentares.json` e `data/temas.json`: só carga inicial do `npm run migrar`; o app não lê.
- Variáveis em `.env.local` (modelo em `.env.example`): `DATABASE_URL`, `ADMIN_SENHA`, `SITE_URL`,
  `GEMINI_API_KEY`, `OPENROUTER_API_KEY` (chaves nunca no banco), `IA_CLI`, `AGENDADOR`, `LANGFUSE_*`.
- Configurações do site editáveis pelo admin: tabela `parametros` (nome, descrição, tipo `numero`/`texto`/
  `texto_longo`/`booleano`, valor, padrão, mínimo/máximo, unidade), tela `/admin/configuracoes` montada a partir
  dela. Itens novos são definidos em `db/esquema.sql` (`INSERT ... ON DUPLICATE KEY UPDATE`, que nunca toca no
  valor) e aplicados por `npm run banco`. No código: `lerParametro(chave, padrão)` (`lib/dados.ts`; sem a linha
  ou sem banco, o padrão). Conferência e conversão em `lib/parametros.mjs` (testado). A tabela `configuracoes`
  continua só para o JSON interno do robô (chave `robo`) e da coleta de votações (chave `votacoes`).
- Reset geral (`/admin/configuracoes`, `ResetGeral.tsx` + ação `resetarTudo`): `TRUNCATE` das tabelas em
  `TABELAS_RESET` (`lib/dados.ts`: falas, citações, publicações, execuções, uso da IA, estatísticas,
  votações, votos, orientações, resultados e histórico da coleta de votações), ids recomeçam do 1. Ficam
  `parlamentares`, `temas`, `projetos` + `projeto_temas` (acompanhar, apelido e resumo são do admin),
  `configuracoes`, `parametros` e `precos_ia`.
  Janela com a contagem do que some e frase `APAGAR TUDO` (`lib/reset.ts`), conferida também na ação.
  Pega as travas `GET_LOCK` do robô (`tribuna_execucao`) e da coleta de votações (`tribuna_votacoes`): com
  qualquer uma rodando, não apaga nada. Tabela nova de dados entra em `TABELAS_RESET`.
- Docker: `Dockerfile` (node 22, três estágios, `npm prune --omit=dev`, roda como `node`) e `docker-compose.yml` só com o
  site; o MySQL fica fora (`DATABASE_URL`, `host.docker.internal` para banco na mesma máquina). `SITE_URL` vai também
  como argumento de build. Ao iniciar roda `scripts/banco.mjs` (`BANCO_AO_INICIAR=0` pula). Volume no `.next/cache`.
  Porta por variável: `PORT` (padrão 3000), publicada com o mesmo número; `PORTA` opcional publica em outro número.
  O layout raiz é `force-dynamic` para o build não precisar do banco.
- `docs/ESPECIFICACAO.md`: etapas e decisões. Leia antes de começar uma etapa.

## Regras do produto

- A citação precisa existir palavra por palavra na transcrição oficial. Nunca reescrever,
  completar ou corrigir o texto da IA. `localizarLiteral` só tolera espaço/quebra de linha e aspas em
  volta, e grava o texto da transcrição, não o da IA. Se não bater: uma nova tentativa, depois descarta.
- Não baixar nem publicar vídeo: só texto e link.
- Dados de exemplo usam sempre parlamentares fictícios. Nunca inventar fala de pessoa real.
- Nada vai para a internet ou redes sociais sem aprovação de um admin (fila em `/admin`).
- Remover parlamentar ou tema só desativa; o histórico publicado permanece.
- A IA escolhe apenas entre os temas ativos; não cria temas. Exceção: para projetos ela pode sugerir um tema
  novo, que só existe se o admin aprovar.
- O feed não cadastra visitantes nem coleta dados deles: só totais diários anônimos (estatísticas).

## API da Câmara (https://dadosabertos.camara.leg.br/api/v2)

- `/deputados/{id}/discursos` traz `transcricao` e a hora da fala. `urlVideo`, `urlAudio` e `uriEvento`
  vêm vazios.
- `urlTexto` aponta o Diário da Câmara do dia seguinte, que só é publicado dias depois
  ("Documento não encontrado" até lá). Guardado em `link_diario`, não é o link principal.
- Link principal do texto: notas taquigráficas (`sitaqweb/TextoHTML.asp`), que existem no mesmo dia.
  O importador busca em `sitaqweb/resultadoPesquisaDiscursos.asp` por orador e data e casa pela hora.
- A sessão é achada por data e hora em `/eventos?...&idOrgao=180`; `urlRegistro` é o YouTube.
- Minutagem: hora da fala menos o início real da transmissão (`startTimestamp` na página do YouTube,
  em UTC; a fala vem em horário de Brasília). A transmissão começa até ~2 min depois da sessão.
  Fala antes do início do vídeo fica sem minutagem.
- A hora da API vem uns 2 min antes da fala real e sem segundos. O vídeo gravado no YouTube pode
  não ter pedaços da transmissão (`endTimestamp - startTimestamp > lengthSeconds`), e aí a posição
  pelo relógio erra depois do corte: com mais de 1 min faltando, fica sem minutagem.
- Vídeo da fala: a página da sessão (`camara.leg.br/evento-legislativo/{id}`) lista um vídeo por
  orador (`link-trecho-video`, `t` = início exato em ms), cortado pela Câmara. Casado por nome e hora
  mais próxima (até 10 min); vai em `falas.link_trecho_video` e é o link principal de vídeo.
  Sai horas depois da sessão: a próxima coleta preenche.
- Votações: `/votacoes?idOrgao=180` (Plenário; inclui simbólicas). O filtro de data da API é estranho (início
  = fim devolve nada): pede-se um dia a mais de cada lado e filtra-se por `data`. `itens` no máximo 100,
  páginas pelo link `next`. Detalhe `/votacoes/{id}` (`proposicoesAfetadas`, `aprovacao`), `/votos` (vazio
  na simbólica: Sim, Não, Abstenção, Obstrução, Artigo 17 = presidente), `/orientacoes` (`siglaPartidoBloco`:
  partido, "Fdr A-B-C", "Bl UniPpPsd..." = 3 primeiras letras de cada partido do bloco em `/blocos`,
  Governo/Oposição/Maioria/Minoria; vazio = liberou). Ausentes = `/deputados` em exercício (hoje, guardado
  1 h) fora da lista de votos.
- Apensação: o prefixo do id da votação é a proposição sob a qual foi registrada (`2119881-412` = PEC
  287/2016), que pode não ser a votada (PEC 26/2026); só a descrição diz.
- Pauta: `/eventos?idOrgao=180` (sessão deliberativa) e `/eventos/{id}/pauta` (`proposicao_` e
  `proposicaoRelacionada_`).

- Perfil no site (`www.camara.leg.br/deputados/{id}?ano=AAAA`, HTML sem JavaScript): única fonte de presença
  (Plenário em dias, comissões em reuniões, justificadas ou não), totais de atividade, cargos, comissões atuais,
  3 maiores emendas, cota e verba de gabinete (gasto, não utilizado, por mês), pessoal, salário, imóvel funcional,
  auxílio-moradia e viagens. A API v2 não tem nada disso; `/deputados/{id}` devolve CPF (nunca guardar).

## API do Senado (https://legis.senado.leg.br/dadosabertos)

- Senadores em exercício: `/senador/lista/atual.json` (não busca por nome; filtra-se localmente).
- Falas: `/senador/{codigo}/discursos.json?dataInicio=AAAAMMDD&dataFim=AAAAMMDD`.
- Texto integral oficial, em texto puro: `/discurso/texto-integral/{CodigoPronunciamento}`.
- Não informa a hora da fala nem vídeo: guarda a data (com a hora de abertura da sessão) e
  `hora_conhecida = false`. Link do texto: `UrlTexto` (página do pronunciamento).
- Escreve "V. Exa." com espaço; o separador de frases trata inicial maiúscula como abreviação.
- Votações: `/votacao?dataInicio=AAAA-MM-DD&dataFim=AAAA-MM-DD`, só nominais, com `votos[]`
  (`siglaVotoParlamentar`), `sigla`/`numero`/`ano`, `idProcesso`, `codigoMateria`, `resultadoVotacao` (A/R),
  sem hora. Totais vêm nulos na aberta (conta-se os votos); na secreta os votos dizem "Votou" e valem os totais.
  Ausências e licenças (MIS, NCom, LP, AP, LS...) = ausente; P-NRV, "Presidente (art. 51 RISF)", Votou = outro.
- Descontinuados (ainda respondem): `/senador/{id}/votacoes`, `autorias`, `relatorias`, `liderancas`. Usar
  `/votacao?dataInicio=&dataFim=` (todas as nominais, com a sigla de cada senador: LS/LP/AP/MIS = licença ou missão,
  NCom = não compareceu; `codigoParlamentar=` filtra), `/processo?codigoParlamentarAutor=`, `/processo/relatoria`.
- Dados administrativos (`adm.senado.gov.br/adm-dadosabertos`): `/api/v1/senadores/{id}/recursos-utilizados?ano=`
  (CEAPS por categoria, gastos fora da cota, benefícios, pessoal). Sem limite da cota, meses nem salário.
- `/processo?sigla=&numero=&ano=`: `apelido` ("PEC do ajuste fiscal"), `situacaoAtual`, `autoria`.
  Pauta e sessão em andamento: `/plenario/agenda/dia/AAAAMMDD.json` (`Materias.Materia[]`, `SituacaoSessao`).

## Planejado (ainda não existe)

Comissões (Câmara e Senado), vídeo do Senado,
publicação no Bluesky e Telegram (X opcional). Deploy no Coolify.
