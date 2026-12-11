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
    npm test              # testes do importador
    npm run build

## Estrutura

- Moldura (`app/componentes/Moldura.tsx`, no `app/layout.tsx`), no estilo Bluesky/X: no computador, menu à
  esquerda (`MenuLateral` em `NavPublica.tsx`; só ícones entre `md` e `lg`), coluna central de 600 px com
  bordas e cabeçalho fixo com a marca no meio, e a partir de `xl` a coluna da direita (`ColunaDireita.tsx`:
  busca e temas em alta dos últimos 30 dias, `temasEmAlta` em `lib/indices.mjs`). No celular: cabeçalho
  fixo (Sobre, marca, tema) e `dock` embaixo (`#nav-publica-movel`, o `body` reserva `pb-16`).
  `SubirTopo.tsx`: botão de voltar ao topo. Em `/admin` a `Moldura` só repassa: a moldura do painel (mesmo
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
  exigem webpack), registrado por `RegistrarSW.tsx` só em produção; `/sw.js` sai sem cache (`next.config.ts`).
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
- Estatísticas (só admin, `/admin/estatisticas`): tabela `estatisticas_diarias`, só totais por
  (dia de Brasília, evento, página, alvo, canal); nunca IP, user-agent, cookie nem horário.
  Eventos: `abertura` (citação, parlamentar `casa:id_oficial`, tema `slug`, partido `sigla`, UF), `compartilhamento` (rede do
  botão, `imagem`) e `previa` (robô da rede buscando o card, contado em `app/citacao/[id]/opengraph-image.tsx`).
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
  continua só para o JSON interno do robô.
- Reset geral (`/admin/configuracoes`, `ResetGeral.tsx` + ação `resetarTudo`): `TRUNCATE` das tabelas em
  `TABELAS_RESET` (`lib/dados.ts`: falas, citações, publicações, execuções, uso da IA, estatísticas), ids
  recomeçam do 1. Ficam `parlamentares`, `temas`, `configuracoes`, `parametros` e `precos_ia`.
  Janela com a contagem do que some e frase `APAGAR TUDO` (`lib/reset.ts`), conferida também na ação.
  Pega a mesma trava `GET_LOCK` do robô: com execução rodando, não apaga nada. Tabela nova de dados entra
  em `TABELAS_RESET`.
- `docs/ESPECIFICACAO.md`: etapas e decisões. Leia antes de começar uma etapa.

## Regras do produto

- A citação precisa existir palavra por palavra na transcrição oficial. Nunca reescrever,
  completar ou corrigir o texto da IA. `localizarLiteral` só tolera espaço/quebra de linha e aspas em
  volta, e grava o texto da transcrição, não o da IA. Se não bater: uma nova tentativa, depois descarta.
- Não baixar nem publicar vídeo: só texto e link.
- Dados de exemplo usam sempre parlamentares fictícios. Nunca inventar fala de pessoa real.
- Nada vai para a internet ou redes sociais sem aprovação de um admin (fila em `/admin`).
- Remover parlamentar ou tema só desativa; o histórico publicado permanece.
- A IA escolhe apenas entre os temas ativos; não cria temas.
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

## API do Senado (https://legis.senado.leg.br/dadosabertos)

- Senadores em exercício: `/senador/lista/atual.json` (não busca por nome; filtra-se localmente).
- Falas: `/senador/{codigo}/discursos.json?dataInicio=AAAAMMDD&dataFim=AAAAMMDD`.
- Texto integral oficial, em texto puro: `/discurso/texto-integral/{CodigoPronunciamento}`.
- Não informa a hora da fala nem vídeo: guarda a data (com a hora de abertura da sessão) e
  `hora_conhecida = false`. Link do texto: `UrlTexto` (página do pronunciamento).
- Escreve "V. Exa." com espaço; o separador de frases trata inicial maiúscula como abreviação.

## Planejado (ainda não existe)

Comissões (Câmara e Senado), vídeo do Senado,
publicação no Bluesky e Telegram (X opcional). Deploy no Coolify.
