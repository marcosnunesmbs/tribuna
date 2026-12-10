# Proposal

## Why

O admin não sabe o que acontece com as citações depois de publicadas: quais são abertas, quais são
compartilhadas, em que rede e se o compartilhamento trouxe leitores. Sem isso, não dá para avaliar
temas, parlamentares acompanhados nem o próprio trabalho de curadoria. A medição precisa respeitar a
promessa do site de não coletar dados do visitante.

## What Changes

- Contagem anônima de aberturas da página da citação e das páginas de parlamentar e de tema, com a
  origem (rede da marca `?de=`, busca, outro site ou direto).
- Contagem anônima de cliques em compartilhar, por citação e por rede (inclui copiar link e baixar imagem).
- Contagem de prévias geradas pelos robôs das redes ao buscar a imagem do card (sinal de que o link
  foi colado naquela rede, mesmo sem usar o botão); tratada como tendência, não total.
- Totais guardados por dia, sem registro individual, sem cookie no visitante, sem IP gravado.
- Descarte de robôs, de recarregamentos na mesma aba e das visitas do próprio admin.
- Painel `/admin/estatisticas` só para admin: totais do período com variação, série por dia, redes
  (cliques × aberturas vindas delas), citações, parlamentares e temas mais abertos.

## Capabilities

### New Capabilities
- `estatisticas`: medição anônima e agregada de aberturas, compartilhamentos e prévias, e o painel
  do admin que a apresenta.

### Modified Capabilities
- `feed-publico`: a regra de privacidade do visitante passa a permitir o envio de eventos anônimos,
  sem identificador, gravados só como totais diários.

## Impact

- Banco: nova tabela `estatisticas_diarias` (em `db/esquema.sql` e `ALTERACOES` de `scripts/banco.mjs`).
- Nova rota `app/api/evento/route.ts`; novo componente cliente de contagem nas páginas públicas.
- `app/componentes/Compartilhar.tsx` (gancho `aoCompartilhar`, da change `botao-compartilhar`).
- Rotas de imagem de compartilhamento (contagem de prévias).
- `app/admin/estatisticas/`, `app/admin/NavAdmin.tsx`, login do painel (marca "não contar").
- Depende de `botao-compartilhar` (marca `?de=` e gancho) e usa as páginas de
  `paginas-parlamentar-tema-seo`; implementar depois delas.
