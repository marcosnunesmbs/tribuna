# Tasks

## 1. Banco

- [x] 1.1 Adicionar em `db/esquema.sql` e em `ALTERACOES` (`scripts/banco.mjs`) a origem `avulsa` e a coluna `execucoes.filtros JSON NULL`; verificar rodando `npm run banco` duas vezes (a segunda não aplica nada) e conferindo com `SHOW CREATE TABLE execucoes`

## 2. Regras puras

- [x] 2.1 Criar `scripts/avulsa.mjs` com `validarFiltros` (ao menos um filtro, datas válidas, `de <= ate`, até 365 dias, parlamentares e temas existentes e ativos, mensagens em pt-BR) e testes em `scripts/avulsa.test.mjs` cobrindo cada recusa; verificar com `npm test`
- [x] 2.2 Adicionar `condicaoElegiveis(filtros)` (regra B: sem citação em qualquer status; "analisada sem citação" só com filtro de tema; período e parlamentares) com testes do SQL e dos parâmetros gerados para os casos só parlamentar, só tema e ambos; verificar com `npm test`
- [x] 2.3 Adicionar `estimarCusto` (caracteres/4 de entrada, ~300 de saída por fala, `escolherCusto`; `null` sem preço; zero para palavras-chave) com testes; incluir o arquivo de teste no script `test` do `package.json` e verificar com `npm test`

## 3. Coleta e seleção

- [x] 3.1 `coletar` aceita `parlamentarIds` e `de`/`ate` (sem eles, comportamento atual); conferir se a API de discursos da Câmara pagina em períodos longos e tratar a paginação se preciso; verificar com uma coleta de terminal de 1 parlamentar fictício ou real num período de 60 dias, confirmando no log que só ele foi lido
- [x] 3.2 `selecionar` aceita `filtros`: consulta das falas com `condicaoElegiveis` (mesma ordem e limite) e `temasDoPrompt` restrito aos temas filtrados, usados também na conferência; sem filtros, nada muda; verificar com `npm test` e com uma execução avulsa só de tema em que uma fala com citação pendente não é enviada ao motor
- [x] 3.3 Rastreio: metadados `filtroParlamentares`, `filtroTemas` e `periodo` nos traces da execução avulsa; verificar num trace do Langfuse (com as chaves ligadas) a tag `avulsa` e os metadados

## 4. Execução e prévia

- [x] 4.1 `abrirExecucao` aceita `origem: 'avulsa'` e `filtros`: grava `filtros` e `dias` (tamanho do período), pula a coleta sem parlamentar (com linha no log) e repassa os filtros; verificar pela linha em `execucoes` de uma execução avulsa
- [x] 4.2 `previaAvulsa(db, { filtros, motor, modelo, limite })` com as duas consultas agregadas e `carregarPrecos`, sem pegar a trava; verificar comparando o total da prévia com um `COUNT` manual no banco para os mesmos filtros

## 5. Terminal

- [x] 5.1 `scripts/importar.mjs`: `--parlamentar=casa:id_oficial[,…]`, `--tema=slug[,…]`, `--de=`, `--ate=` e `--previa`; filtro inválido termina com erro dizendo qual; atualizar o cabeçalho de uso do arquivo; verificar `--previa` (não cria linha em `execucoes`) e uma execução avulsa real com `--limite=2`

## 6. Painel

- [x] 6.1 `lib/robo.ts`: `dispararAvulsa(filtros, ajustes)` no padrão de `dispararExecucao` (conexão dedicada, segundo plano, `ocupado` quando há trava); textos `avulsa-iniciada` e erros de validação em `lib/avisos.ts`; verificar disparando duas seguidas (a segunda é recusada)
- [x] 6.2 Ações `calcularPrevia` e `executarAvulsa` em `app/admin/acoes.ts`, com `exigirAdmin()` e validação no servidor por `validarFiltros`; verificar que um envio sem filtro é recusado mesmo com o botão burlado
- [x] 6.3 Seção "Execução avulsa" em `/admin/robo` (componente de cliente): parlamentares com busca, temas, de/até (padrão 30 dias), motor/modelo/limite/paralelo; "Calcular prévia" mostra falas, limite, custo (ou "custo desconhecido") e o aviso sobre a coleta; "Executar" só liberado com a assinatura atual igual à da prévia; verificar no navegador, contra um build isolado, que mudar um filtro bloqueia o botão de novo
- [x] 6.4 Histórico: origem "avulsa" e resumo dos filtros na linha da execução; esqueleto de `app/admin/loading.tsx` revisto se o desenho mudou; verificar no painel depois de uma execução avulsa

## 7. Documentação e integração

- [x] 7.1 `CLAUDE.md`: execução avulsa na seção do robô (filtros, regra B, prévia, terminal) e "Reprocessar falas ao criar tema" removido do planejado; `openspec validate execucao-avulsa --strict` sem erros
- [x] 7.2 Integração: com um tema novo, rodar prévia e execução avulsa pelo painel e confirmar que (a) citações pendentes e decididas ficam intactas, (b) só falas sem citação do período foram analisadas, (c) o custo registrado em `uso_ia` fica na ordem de grandeza da prévia; `npm test` e `npm run build` em cópia isolada passam

## Workflow follow-up

- Arquivar a change depois da revisão.
