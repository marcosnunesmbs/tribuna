# Tasks

## 1. Banco

- [x] 1.1 Adicionar `mandato JSON NULL` e `mandato_em DATETIME NULL` a `parlamentares` em `db/esquema.sql` e a alteração idempotente em `scripts/banco.mjs`; verificar com `npm run banco` (aplica uma vez, segunda execução sem "Alteração aplicada")

## 2. Leitura da Câmara (pura)

- [x] 2.1 Gravar fixtures reduzidas em `lib/fixtures/` (HTML do perfil do ano e JSON de `/deputados/{id}/orgaos` e `/frentes`), com nomes trocados por fictícios e sem CPF; verificar que nenhum arquivo contém "cpf" nem nome real
- [x] 2.2 Implementar em `lib/mandato.mjs` `lerPerfilCamara(html)` por seção (presença Plenário/comissões, atividade, cargos, emendas, cota com meses, verba de gabinete, pessoal, recursos, data "Informações atualizadas em"), cada seção em falha isolada; verificar com testes em `lib/mandato.test.mjs` (valores da fixture, seção com rótulo trocado vai para `falhas` sem afetar as outras)
- [x] 2.3 Comissões atuais (titular/suplente) lidas da página do perfil e contagem de frentes pela API; verificar com teste que o resultado só tem campos permitidos

## 3. Leitura do Senado (pura)

- [x] 3.1 Gravar fixtures do Senado (`recursos-utilizados`, `comissoes`, `cargos`, `licencas`, votações do ano e do senador) com nomes fictícios; verificar ausência de dados pessoais
- [x] 3.2 Implementar `deRecursosSenado` (cota por categoria, fora da cota, pessoal, imóvel funcional, auxílio-moradia), `deComissoesSenado` e `deCargosSenado` (só vigentes no ano); verificar com testes
- [x] 3.3 Implementar `presencaSenado(votacoes, codigo)` (votou, em licença ou missão, não compareceu) e `licencasSenado` e contagens de autoria, relatoria e discursos; verificar com testes, incluindo votação no primeiro e no último dia de uma licença
- [x] 3.4 Implementar `cacheVencido(mandatoEm, agora)` (12 h) e a ordem das seções; verificar com testes de 11 h 59 e 12 h 01; `npm test` passa

## 4. Busca, cache e trava (servidor)

- [x] 4.1 Criar `lib/mandato.ts` com `dadosDoMandato(parlamentar)`: lê a coluna, busca as fontes da Casa em paralelo com tempo-limite de 8 s e `User-Agent` genérico, grava JSON e `mandato_em` quando ao menos uma seção foi lida; verificar em script de terminal com um deputado e um senador reais que o JSON gravado tem as seções esperadas e nenhum dado pessoal
- [x] 4.2 Trava em memória por `casa:id` e retorno da cópia antiga com `falhou: true` quando a Casa falha; verificar simulando tempo-limite (URL inválida) que a cópia antiga volta e o log `[mandato]` registra a falha
- [x] 4.3 Contagens "No Tribuna" (citações publicadas, votos, votos diferentes do partido) a partir dos dados locais; verificar contra a aba Votos do mesmo perfil

## 5. Aba no perfil

- [x] 5.1 Pôr a aba "Mandato" antes de "Votos" no bloco fixo de `app/parlamentar/[casa]/[id]/page.tsx` (`?aba=mandato`), mantendo "Todas" como padrão; verificar em 127.0.0.1:3100 que as duas abas ficam visíveis ao rolar os temas
- [x] 5.2 Criar `Mandato.tsx` com as seções na ordem da spec (barras de presença, números de atividade, cota com meses ou categorias, verba, emendas com link "Todas as emendas", comissões e cargos, frentes, recursos, No Tribuna) e o rodapé com fonte, data e link oficial; verificar com um deputado e um senador reais no celular (390 px) e no computador, temas claro e escuro
- [x] 5.3 Envolver a aba em `Suspense` com `EsqueletoMandato` (peças de `Esqueletos.tsx`, larguras fixas) e mostrar os avisos de Casa fora do ar (com cópia e sem cópia); verificar com cache apagado (esqueleto aparece, cabeçalho fica) e com fonte bloqueada (aviso certo)
- [x] 5.4 Conferir que abrir "Todas", "Votos" ou um tema não faz requisição às Casas; verificar pelo log do servidor

## 6. Documentação

- [x] 6.1 Atualizar `CLAUDE.md` (Estrutura: aba Mandato, módulos e cache; APIs da Câmara e do Senado: página do perfil, `recursos-utilizados`, serviços substitutos); verificar que os caminhos citados existem

## 7. Integração

- [x] 7.1 Rodar `npm test` e o build isolado (cópia em `%TEMP%\tribuna-build`, `npx next build`); verificar que ambos passam
- [x] 7.2 `npx openspec validate aba-mandato --strict`; verificar que passa
