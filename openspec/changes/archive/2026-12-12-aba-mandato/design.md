# Design

## Context

Motivação e escopo em proposal.md; comportamento em `specs/mandato-parlamentar` e `specs/pagina-parlamentar`.

Fatos conferidos em 12/12/2026 que moldam o desenho:

- **Câmara, API v2** (`dadosabertos.camara.leg.br/api/v2`): `/deputados/{id}` (devolve CPF, nome civil,
  nascimento: descartar), `/deputados/{id}/orgaos` (titular/suplente, `dataFim` nula = atual), `/deputados/{id}/frentes`.
  Não tem presença, emendas, verba de gabinete, cargos nem recursos.
- **Câmara, página do perfil** (`www.camara.leg.br/deputados/{id}?ano=AAAA`, HTML de ~130 KB, sem JavaScript para
  os números): blocos "Presença em Plenário" (dias) e "Presença em Comissões" (reuniões) com presenças e ausências
  justificadas/não justificadas; "Propostas legislativas de sua autoria / relatadas", "Votações nominais",
  "Discursos"; "Cargos"; "Emendas aprovadas ao orçamento da união" (3 maiores com Autorizado/Empenhado/Pago e link
  `/todas-emendas?ano=`); "Cota parlamentar" (gasto, não utilizado, % e tabela por mês com % do limite mensal);
  "Verba de gabinete" (gasto, não utilizado, por mês); "Pessoal de gabinete"; "Salário mensal bruto"; "Imóvel
  funcional"; "Auxílio-moradia"; "Viagens em missão oficial"; vários "Informações atualizadas em DD/MM/AAAA HH:MM".
- **Senado, dados abertos legislativos** (`legis.senado.leg.br/dadosabertos`): `/senador/{id}/comissoes.json`,
  `/senador/{id}/cargos.json`, `/senador/{id}/licencas.json`, `/senador/{id}/discursos.json` (já usado pela coleta).
  Descontinuados (ainda respondem): `/senador/{id}/votacoes`, `autorias`, `relatorias`, `liderancas`; substitutos:
  `/votacao?codigoParlamentar=&dataInicio=&dataFim=` (só as votações em que ele tem registro, com o voto dele),
  `/votacao?dataInicio=&dataFim=` (todas as nominais do período, ~1,5 MB no ano, já com a sigla de cada senador:
  Sim/Não/Votou/P-NRV, LS/LP/AP/MIS = licença ou missão, NCom = não compareceu), `/processo?codigoParlamentarAutor=&dataInicio=`,
  `/processo/relatoria`, `/composicao/lideranca`.
- **Senado, dados administrativos** (`adm.senado.gov.br/adm-dadosabertos`): `/api/v1/senadores/{id}/recursos-utilizados?ano=`
  com `cotas` (CEAPS por categoria e total), `gastosNaoInclusos`, `beneficios` (imóvel funcional, auxílio-moradia)
  e `pessoal` (quantidade no gabinete). Sem limite da cota, sem meses, sem salário.
- O Tribuna já guarda votações do Senado, mas só as de projeto de mérito, e votos só de alguns tipos: não serve como
  total de votações nominais do ano. Por isso a presença do senador vem da API de votações.
- Mudar só os parâmetros da mesma rota não mostra o `loading.tsx` (CLAUDE.md); a página do parlamentar é
  `force-dynamic` e usa `carregarParlamentar` com `cache` do React.

## Goals / Non-Goals

**Goals:**
- Uma busca por parlamentar a cada 12 h, nunca nas outras abas, nunca em build ou sitemap.
- Leitura de cada fonte em funções puras testadas com respostas e HTML gravados, separadas do acesso à rede.
- Falha por seção: uma seção ilegível some; as outras seguem.

**Non-Goals:**
- Anos anteriores, comparação ou ranking entre parlamentares, histórico das buscas.
- Aquecimento agendado do cache (pode vir depois, pelas aberturas em `estatisticas_diarias`).
- Emendas do Senado e Portal da Transparência.

## Decisions

0. **Ajustes feitos na implementação.** Comissões atuais da Câmara vêm da própria página do perfil ("É integrante
   das seguintes comissões", com titular/suplente), que lista só comissões; `/deputados/{id}/orgaos` mistura
   secretarias e coordenações e ficou de fora. A presença do senador sai só da lista de votações do ano (a sigla de
   cada um já diz licença, missão ou falta); as licenças oficiais entram só como complemento (quantas e quantos dias).
   A lista do ano é guardada em memória por 12 h e serve a todos os senadores.

1. **Duas colunas em `parlamentares`: `mandato JSON` e `mandato_em DATETIME`.** Um `UPDATE` por busca, sem tabela
   nova, formato livre para crescer. Alternativa (tabela `parlamentar_mandato` por ano) adiada: só o ano corrente.
   O JSON segue o formato do artefato aprovado: `casa`, `ano`, `atualizadoNaCasa`, uma chave por seção (ausente quando
   não lida) e `falhas` (seções que falharam na última busca). `mandato_em` fica em horário de Brasília, como o resto
   do banco (conexão com `SET time_zone = '-03:00'` ou comparação feita no Node com a data lida).

2. **Módulo puro `lib/mandato.mjs`** (testado em `lib/mandato.test.mjs`): `lerPerfilCamara(html)` (por seção,
   cada uma em `try` próprio, devolve `{ dados, falhas }`), `deOrgaosCamara`, `deRecursosSenado`, `deComissoesSenado`,
   `deCargosSenado`, `presencaSenado({ todas, dele, licencas })` (não votadas = em licença se a data cai numa licença,
   senão ausente), `cacheVencido(mandatoEm, agora)`, `ordemDasSecoes`. Leitura do HTML pelo texto sem tags, procurando
   os rótulos fixos ("Presença em Plenário", "Ausências justificadas"...) e lendo os números seguintes; número que não
   casa com o formato esperado = seção em `falhas`, nunca valor parcial. Sem biblioteca de HTML nova.
   Fixtures em `lib/fixtures/` com HTML e JSON reais reduzidos e nomes trocados por fictícios.

3. **Módulo de servidor `lib/mandato.ts`**: `dadosDoMandato(parlamentar)` lê a coluna; se vencida, busca. Requisições
   em paralelo com `fetch` + `AbortSignal.timeout(8000)` e `User-Agent` genérico do projeto (sem dados pessoais).
   Trava: `Map` em memória de promessas por `casa:id` (aberturas simultâneas esperam a mesma busca). Basta um processo;
   com várias instâncias, no pior caso duas buscas, aceitável. Gravação só se ao menos uma seção da Casa foi lida;
   se tudo falhou, mantém a cópia antiga e devolve `{ dados: antigos, falhou: true }`.
   Descarte de dados pessoais acontece na conversão (as funções puras só copiam campos permitidos).

4. **Página**: `?aba=mandato` renderiza `<Suspense key="mandato" fallback={<EsqueletoMandato/>}>` com um componente de
   servidor assíncrono que chama `dadosDoMandato`. Cabeçalho e abas ficam fora do `Suspense`, então seguem na tela.
   Seções em `app/parlamentar/[casa]/[id]/Mandato.tsx`, barras em HTML com `%` de largura e cores do tema
   (`bg-voto-sim`, `bg-voto-nao`, `bg-voto-abs`, `bg-voto-ausente`, `bg-secondary`), classes escritas por inteiro.
   "No Tribuna" sai de consultas locais (citações publicadas, `votosDoParlamentar`), sempre ao vivo.
   A aba `Mandato` entra antes de `Votos` no bloco fixo já existente.

5. **Ano**: o corrente em Brasília. Em janeiro, com poucos dados, a aba mostra o que houver; seletor de ano fica fora.

## Risks / Trade-offs

- [A página da Câmara muda de estrutura] → leitura por rótulos, falha por seção, log `[mandato]` com a seção e o
  deputado, teste com fixture; seção escondida em vez de número errado.
- [Serviços do Senado em transição de versão] → usar só os substitutos; os descontinuados não entram.
- [Primeira abertura do dia lenta (até 8 s)] → esqueleto imediato; cópia antiga mostrada quando a Casa falha.
- [Carga nas Casas] → no máximo uma busca por parlamentar a cada 12 h, só quando alguém abre a aba.
- [Leitura injusta dos números] → texto curto de cada regra ("a cota acumula entre os meses", "votações nominais,
  não sessões") ao lado da seção e link para o detalhe oficial.

## Migration Plan

`npm run banco` aplica a alteração (`parlamentares.mandato`, `parlamentares.mandato_em`), idempotente; no contêiner,
ao iniciar. Sem dados a migrar: a primeira abertura de cada perfil preenche. Para desfazer, basta tirar a aba; as
colunas podem ficar.
