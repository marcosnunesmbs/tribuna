# Design

## Context

- Páginas públicas são componentes de servidor; robôs de prévia (WhatsApp, Telegram, X, Facebook,
  Bluesky) buscam o HTML e a imagem do card, mas não executam JavaScript. O Googlebot executa.
- O cookie do painel (`tribuna_admin`) só vale no caminho `/admin`: páginas públicas e rotas de API
  não sabem se o visitante é admin.
- O banco é MySQL via `lib/dados.ts` (pool) e `scripts/banco.mjs` (`ALTERACOES` idempotentes).
- A change `botao-compartilhar` traz a marca `?de=` e o gancho `aoCompartilhar(rede)`; a
  `paginas-parlamentar-tema-seo` traz as páginas de parlamentar e tema.

## Goals / Non-Goals

**Goals:**
- Números confiáveis o bastante para decisão editorial, com custo de gravação mínimo.
- Nenhum dado pessoal gravado; nada de serviço externo de análise.

**Non-Goals:**
- Visitantes únicos, tempo na página, funil, mapa de cliques.
- Números públicos.
- Exportação (pode vir depois).

## Decisions

- **Tabela agregada `estatisticas_diarias`:** `dia DATE`, `evento ENUM('abertura','compartilhamento','previa')`,
  `pagina ENUM('citacao','parlamentar','tema')`, `alvo VARCHAR(80)` (id da citação, `casa:id` ou slug
  do tema), `canal VARCHAR(12) NOT NULL DEFAULT ''` (origem da abertura ou rede), `total INT UNSIGNED`;
  chave primária nas cinco primeiras colunas; gravação com
  `INSERT ... ON DUPLICATE KEY UPDATE total = total + 1`. Alternativa: um registro por evento e
  agregação depois. Rejeitada: guarda horário exato por evento (dado mais fino que o necessário) e
  cresce sem limite.
- **Aberturas contadas no navegador:** componente cliente `ContarAbertura({ pagina, alvo })` nas três
  páginas. No `useEffect`, confere `sessionStorage` (`visto:{pagina}:{alvo}`); se novo, envia
  `navigator.sendBeacon('/api/evento', JSON)` com `{ evento:'abertura', pagina, alvo, canal }`. O canal
  vem de `?de=` ou de `document.referrer` mapeado no próprio navegador (google/bing/duckduckgo →
  `busca`; t.co/x.com → `x`; bsky.app → `bs`; facebook.com → `fb`; mesmo domínio → `interna`; outro →
  `outro`; vazio → `direto`). Só o rótulo é enviado, nunca o endereço de origem.
  Contar no servidor foi rejeitado: os robôs de prévia contariam como aberturas.
- **Cliques:** o gancho `aoCompartilhar(rede)` envia `sendBeacon` com `{ evento:'compartilhamento',
  pagina:'citacao', alvo, canal: rede }`. `sendBeacon` não bloqueia a navegação.
- **Prévias:** nas rotas de imagem do card, um mapa de user-agent → rede (`WhatsApp`, `TelegramBot`,
  `Twitterbot`, `facebookexternalhit`, `Bluesky Cardyb`) grava `evento='previa'` sem esperar a gravação
  terminar (`void registrar(...).catch(() => {})`).
- **`/api/evento` (POST):** valida o JSON contra listas fechadas (evento, página, canais), descarta
  user-agent de robô (`/bot|crawler|spider|preview|headless/i`), descarta se o cookie `tribuna_nao_contar`
  existir, confere que o alvo existe e está publicado (cache em memória de 5 min com os ids publicados),
  aplica o freio de 1 por minuto por (IP, evento, página, alvo, canal) num `Map` em memória com limpeza
  periódica, e grava. Responde sempre 204, para não dar sinal a quem tenta abusar.
- **Admin não conta:** a ação de login grava também o cookie `tribuna_nao_contar=1` com `path: '/'`,
  sem identificação, e o logout o remove. Alternativa: `localStorage` marcado pelo painel. Rejeitada:
  o servidor também precisa saber, para ignorar o envio mesmo de páginas abertas noutra aba.
- **Painel `/admin/estatisticas`:** consultas `SUM(total)` por período, com o período anterior de mesmo
  tamanho para a variação. Série por dia preenchendo dias sem dados com zero. Redes: cliques
  (`compartilhamento`) × aberturas com o mesmo canal. Mais abertos: `JOIN` com `citacoes`/`parlamentares`/
  `temas` com `LEFT JOIN` para mostrar "citação excluída". Parlamentar soma aberturas da página e das
  citações dele (via `falas.parlamentar_id`); tema soma página e citações com o tema. Gráficos em SVG/HTML
  próprio (barras e linha), sem biblioteca. Nova aba "Estatísticas" no `NavAdmin`.

## Risks / Trade-offs

- [Sem identificador, a mesma pessoa em abas diferentes conta duas vezes] → aceito; o número é
  "aberturas", não "pessoas", e o painel diz isso.
- [Bloqueadores de anúncio podem barrar `sendBeacon` para `/api/evento`] → subcontagem aceita; nome
  neutro da rota ajuda.
- [Freio em memória some ao reiniciar e não vale entre instâncias] → suficiente para uma instância no
  Coolify; números só do admin.
- [Prévias são subcontadas por causa do cache das redes] → painel rotula como tendência.
- [IP usado no freio em memória] → nunca gravado, descartado em até 1 minuto; documentar em `/sobre`.

## Migration Plan

`npm run banco` cria a tabela (alteração idempotente). Sem dados antigos para migrar. Rollback: as
páginas funcionam sem a tabela se a gravação falhar (erros engolidos na rota); remover a tabela não
afeta o resto.
