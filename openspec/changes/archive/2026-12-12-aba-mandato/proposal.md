# Proposal

## Why

O perfil do parlamentar mostra o que ele disse (citações) e como votou (aba Votos), mas não mostra o resto do
mandato: presença, gastos, comissões e cargos. Esses dados são públicos nas Casas, porém espalhados entre APIs e
páginas. Proposta e mockups aprovados no artefato https://claude.ai/artifact/VznHddzU7ySwSCpHQj4tJJ.

## What Changes

- Nova aba "Mandato" no perfil (`?aba=mandato`), fixa à esquerda antes de "Votos"; as abas de tema continuam
  rolando de lado. O perfil continua abrindo em "Todas".
- Seções da aba, cada uma só quando a Casa publica o dado: presença, atividade do ano, cota parlamentar, verba de
  gabinete e pessoal, emendas ao Orçamento (só Câmara), comissões e cargos, frentes (só Câmara), recursos do
  mandato e "No Tribuna" (citações, votos, votos diferentes do partido).
- Câmara: API de dados abertos (cadastro, órgãos, frentes) e leitura da página do perfil no site
  (`camara.leg.br/deputados/{id}?ano=`) para presença, totais de atividade, cota, verba, emendas, cargos e recursos.
- Senado: só APIs (dados abertos legislativos e administrativos). Presença do senador = participação nas votações
  nominais do Plenário no ano (API de votações do Senado), com as não votadas separadas entre licença oficial e
  ausência. Sem emendas, salário e viagens.
- Busca ao abrir a aba, com cache de 12 h na linha do parlamentar: colunas novas `parlamentares.mandato` (JSON) e
  `parlamentares.mandato_em`. Falha da Casa mostra a versão guardada com a data, ou um aviso com o link oficial.
  Seção que não puder ser lida some, sem afetar as outras.
- Só o ano corrente. Nunca guardar nem mostrar CPF, nome civil, endereço, chefe de gabinete ou passaporte.

## Capabilities

### New Capabilities
- `mandato-parlamentar`: dados do mandato de deputados e senadores vindos das fontes oficiais (seções, fontes,
  cache de 12 h, falha por seção, dados que nunca são guardados) e a aba "Mandato" que os mostra.

### Modified Capabilities
- `pagina-parlamentar`: a aba "Votos" deixa de ser a primeira; "Mandato" e "Votos" ficam fixas à esquerda,
  nessa ordem, separadas das abas de tema.

## Impact

- Banco: `db/esquema.sql` e `scripts/banco.mjs` (duas colunas em `parlamentares`).
- Novo módulo de leitura das fontes (puro e testado: conversão das respostas das APIs e leitura do HTML do perfil
  da Câmara) e um módulo de servidor com busca, trava e cache.
- `app/parlamentar/[casa]/[id]/page.tsx` (aba e seções), esqueleto da rota (`loading.tsx`/`Esqueletos.tsx`).
- Requisições externas novas: `dadosabertos.camara.leg.br`, `www.camara.leg.br`, `legis.senado.leg.br`,
  `adm.senado.gov.br` (no máximo uma busca por parlamentar a cada 12 h).
- `CLAUDE.md` (estrutura e APIs).
