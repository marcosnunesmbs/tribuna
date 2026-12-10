# Tasks

## 1. Banco

- [x] 1.1 Adicionar `estatisticas_diarias` em `db/esquema.sql` e em `ALTERACOES` de `scripts/banco.mjs`; verificar rodando `npm run banco` duas vezes (a segunda não altera nada)
- [x] 1.2 Criar em `lib/dados.ts` a gravação com `ON DUPLICATE KEY UPDATE total = total + 1` e a lista de ids publicados com cache de 5 min; verificar com um script de terminal que duas gravações iguais resultam em `total = 2`

## 2. Recepção de eventos

- [x] 2.1 Criar `app/api/evento/route.ts` com validação por listas fechadas, descarte de robôs, de alvo não publicado e do cookie `tribuna_nao_contar`, freio de 1 por minuto em memória e resposta 204; verificar com `curl` (evento válido grava; robô, alvo inválido e repetição não gravam)
- [x] 2.2 Escrever testes das funções puras (classificação de user-agent, validação do corpo, mapeamento de origem por referrer, freio) e verificar que `npm test` passa
- [ ] 2.3 Gravar e apagar o cookie `tribuna_nao_contar` no login e no logout do painel; verificar no navegador que, logado, abrir citações não altera os totais

## 3. Envio pelas páginas

- [x] 3.1 Criar `app/componentes/ContarAbertura.tsx` (sessionStorage, `?de=` ou referrer mapeado, `sendBeacon`) e usá-lo nas páginas de citação, parlamentar e tema; verificar que abrir conta 1, recarregar não conta e `?de=wa` conta como WhatsApp
- [x] 3.2 Preencher o gancho `aoCompartilhar(rede)` do botão com `sendBeacon`; verificar que cada opção do menu incrementa a rede certa e que a rede abre sem atraso
- [x] 3.3 Contar prévias nas rotas de imagem do card pelo user-agent; verificar com `curl -A "TelegramBot (like TwitterBot)"` que a prévia do Telegram é contada e um navegador comum não

## 4. Painel

- [x] 4.1 Criar as consultas do painel (totais e variação, série diária com zeros, redes, mais abertos com `LEFT JOIN`); verificar contra dados inseridos à mão num banco de teste dentro de uma transação desfeita
- [x] 4.2 Criar `app/admin/estatisticas/page.tsx` (período 7/30/90, cartões, série por dia, redes, listas de mais abertos, estado vazio) e a aba "Estatísticas" no `NavAdmin`; verificar no navegador com e sem dados e que sem sessão leva ao login

## 5. Documentação e integração

- [x] 5.1 Atualizar `/sobre` (o que é contado, que nada identifica o visitante) e `CLAUDE.md` (tabela, rota, regras de contagem); verificar o texto publicado na página
- [x] 5.2 Rodar `npx tsc --noEmit`, `npm test` e `npm run build` sem erros e conferir na aba Rede do navegador que nenhum cookie é criado para um visitante sem login

## Workflow follow-up

- Implementar depois de `botao-compartilhar` e `paginas-parlamentar-tema-seo`.
- Arquivar a change depois da revisão (`openspec archive estatisticas-admin`).
