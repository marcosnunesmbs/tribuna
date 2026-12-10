# Tasks

## 1. Regras puras (`lib/vistos.mjs`)

- [x] 1.1 Criar `lib/vistos.mjs` com: ler/validar o JSON de `tribuna:vistos` (entrada inválida vira lista vazia), marcar um id com corte nos 500 mais recentes, separar novidades e já vistas numa janela de 14 dias pela data de publicação, agrupar novidades por parlamentar (rodinhas pela publicação mais recente; falas da mais antiga para a mais nova), ordenar as já vistas da mais recente para a mais antiga, e tempo do story (4 s + 1 s a cada 15 caracteres); verificar com `lib/vistos.test.mjs` cobrindo cada cenário da spec `novidades` (fala antiga publicada hoje, fora da janela, ordem de duas rodinhas, 150 caracteres = 14 s, corte em 500, JSON corrompido)
- [x] 1.2 Incluir `lib/vistos.test.mjs` no script `npm test` e verificar que `npm test` passa

## 2. Dados no servidor

- [x] 2.1 Adicionar `publicadaEm` (`decidido_em`, horário de Brasília) ao tipo `Citacao` e a `carregar()` em `lib/dados.ts`; verificar com `npx tsc --noEmit` e com o feed abrindo igual a antes
- [x] 2.2 No feed, montar a lista da janela (publicadas nos últimos 14 dias, até 200) com só os campos do leitor e os links de compartilhar já prontos, e passá-la ao componente da faixa; verificar no HTML de `/` que a lista vem e que nenhuma citação fora da janela aparece nela

## 3. Lista de vistas no navegador

- [x] 3.1 Criar o acesso ao `localStorage` (`tribuna:vistos`) em volta de `lib/vistos.mjs`: ler, marcar, avisar a mesma página e outras abas; tudo em `try/catch`; verificar no navegador que marcar numa aba atualiza a outra e que com armazenamento bloqueado nada quebra
- [x] 3.2 Marcar como visto no feed: observador no `Card` (60% visível por 2 s, cancelado ao sair da tela); verificar no navegador que parar 2 s num cartão grava o id e que rolar rápido não grava
- [x] 3.3 Marcar como visto ao abrir `/citacao/[id]`; verificar no navegador que abrir a página grava o id

## 4. Faixa de novidades

- [x] 4.1 Componente da faixa acima da busca: rodinhas com foto (`Avatar`), nome curto, anel na cor do tema e número de novas; só aparece depois de montar; verificar no navegador com a lista de vistas vazia (todas as rodinhas) e com JavaScript desligado (sem faixa, feed igual)
- [x] 4.2 Estado "Você está em dia · Rever" quando não há novidade; verificar marcando todas como vistas pelo console e recarregando

## 5. Leitor de stories

- [x] 5.1 Leitor em `<dialog>` modal com cabeçalho (foto, nome, partido-UF da época, Casa, data, fechar), barras de progresso por fala, trecho inteiro em fonte serifada, temas e links (fonte oficial, página da citação, `Compartilhar`); verificar no navegador abrindo uma rodinha
- [x] 5.2 Avanço automático com a duração de `lib/vistos.mjs`, passagem para a próxima rodinha e fechamento no fim, levando a faixa ao estado "em dia"; verificar no navegador com duas rodinhas
- [x] 5.3 Gestos e teclado: toque no terço esquerdo volta, no resto avança, segurar pausa, arrastar para baixo fecha, setas, espaço e Esc; foco volta à rodinha; botão voltar do navegador fecha o leitor; verificar cada um no navegador (toque com a emulação de celular)
- [x] 5.4 Movimento reduzido: sem animação e sem avanço automático; verificar com a emulação de `prefers-reduced-motion` que a fala fica parada por 60 s
- [x] 5.5 Trecho longo cabe encolhendo a letra até 16 px, sem cortar; verificar com o trecho mais longo publicado numa tela de 360×640
- [x] 5.6 Marcar como visto após 2 s no leitor (pausa também pausa a contagem) e "Rever" abrindo as já vistas da janela sem alterar a lista; verificar no navegador

## 6. Estatísticas

- [x] 6.1 Adicionar `stories` a `ORIGENS` e `NOME_CANAL` em `lib/estatisticas.mjs`, com teste em `lib/estatisticas.test.mjs` aceitando `abertura`/`citacao`/`stories` em `validarEvento`; verificar com `npm test`
- [x] 6.2 O leitor envia a abertura com origem `stories` aos 2 s, uma vez por aba (mesma chave de `sessionStorage` de `ContarAbertura`); verificar no navegador que o pedido sai uma vez e que `/admin/estatisticas` mostra "Stories" nas origens

## 7. Documentação

- [x] 7.1 Atualizar a seção Privacidade de `/sobre` (lista de vistas só no navegador) e o `CLAUDE.md` (faixa, leitor, `lib/vistos.mjs`, chave `tribuna:vistos`, origem `stories`); verificar lendo `/sobre` no navegador

## 8. Verificação final

- [x] 8.1 Rodar `npm test`, `npx tsc --noEmit` e `npm run build` sem erros, e percorrer no celular (emulação 390 px) e no computador: primeira visita, ler pelo feed, ler pelos stories, ficar em dia, rever
