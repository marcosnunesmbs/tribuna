# Proposal

## Why

No celular, quem volta ao Tribuna não sabe o que mudou desde a última visita: o feed mostra tudo em
ordem de fala, misturando o que a pessoa já leu com o que acabou de ser publicado. Uma fala curta, com
rosto, data e fonte, cabe numa tela de celular; o formato de stories dá a quem volta um jeito rápido de
ver só o que é novo, sem conta e sem enviar nada ao servidor.

## What Changes

- Faixa de novidades no topo do feed: uma rodinha por parlamentar com citação publicada nos últimos
  14 dias que o navegador ainda não viu, com o número de novas. Esvazia quando o visitante está em dia
  e vira uma linha "Você está em dia · Rever".
- Leitor de stories em tela cheia: uma fala por vez, barra de progresso por fala, avanço automático
  com tempo proporcional ao tamanho do trecho, toque para voltar/avançar, segurar para pausar, deslizar
  para baixo para fechar, teclado no computador. Sem avanço automático com movimento reduzido.
- "Visto" guardado só no navegador (lista de ids no `localStorage`): conta como vista a fala que ficou
  2 s na tela do leitor, o cartão do feed que ficou 2 s pelo menos 60% visível, ou a página da citação
  aberta. Nada disso vai ao servidor.
- "Rever": reabre no mesmo leitor as últimas citações já vistas.
- Estatísticas: abertura de citação pelo leitor conta com a origem nova "stories".
- O feed, a paginação, os filtros e as páginas de citação continuam como estão; a faixa é uma camada
  a mais, só no navegador.

## Capabilities

### New Capabilities
- `novidades`: faixa de novidades e leitor de stories do feed, com o controle de "visto" guardado no
  navegador do visitante.

### Modified Capabilities
- `feed-publico`: o requisito "Privacidade do visitante" passa a permitir guardar no navegador a lista
  de citações vistas (além do tema), sem enviá-la ao servidor.
- `estatisticas`: o requisito "Origem da abertura" ganha a origem "stories".

## Impact

- Página do feed (`app/page.tsx`): dados das novidades vindos do servidor e a faixa acima do formulário.
- Componentes novos no navegador (faixa, leitor, marcação de vistos no `Card` e na página da citação).
- `lib/dados.ts`: data de publicação (`decidido_em`) disponível para as citações do feed.
- `lib/estatisticas.mjs` e o painel `/admin/estatisticas`: origem "stories" (a coluna `canal` já é
  texto; sem migração).
- Página `/sobre`, seção Privacidade: menciona a lista de vistas guardada só no navegador.
- Sem dependência nova.
