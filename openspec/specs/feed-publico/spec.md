# Feed Público Specification

## Purpose
Mostrar ao visitante as citações literais de parlamentares aprovadas pela equipe, com filtros e
link para a fonte oficial de cada fala, sem cadastro nem coleta de dados do visitante.

## Scope
Incluído:
- Home em `/` com as citações e "Carregar mais"; busca, filtros e paginação em `/busca`
- Página individual da citação em `/citacao/{id}`
- Página `/sobre` (método, fontes, quem e quais temas são acompanhados, privacidade)
- Cartão da citação (trecho, parlamentar, temas, links, explicação da IA)
- Tema claro/escuro escolhido pelo visitante

Fora do escopo:
- Imagens e metadados de compartilhamento (ver `compartilhamento`)
- Decisão sobre o que é publicado (ver `moderacao`)

## Requirements

### Requirement: Só citações publicadas
O sistema MUST mostrar no feed e nas páginas públicas apenas citações com status publicada, da
mais recente para a mais antiga pela data da fala. O feed da home MUST também mostrar os resultados de
votação publicados, intercalados com as citações pela data e hora da votação; resultados pendentes ou
descartados MUST NOT aparecer.

#### Scenario: Citação pendente não aparece
- GIVEN uma citação com status pendente
- WHEN o visitante abre o feed
- THEN a citação não aparece na lista

#### Scenario: Página de citação não publicada
- GIVEN uma citação pendente ou descartada com id `c1`
- WHEN o visitante abre `/citacao/c1`
- THEN o sistema responde "não encontrado" (404)

#### Scenario: Resultado publicado no feed
- **GIVEN** uma citação de ontem e um resultado publicado de uma votação de hoje
- **WHEN** o visitante abre a home
- **THEN** o resultado aparece antes da citação

### Requirement: Filtros do feed
A página `/busca` MUST permitir filtrar as citações publicadas por texto livre, parlamentar, tema,
Casa, partido, UF e intervalo de datas, combinando todos os filtros informados, e mostrar os
resultados na própria página. Os filtros SHALL ficar na URL para que o resultado possa ser
compartilhado. A home MUST NOT ter busca nem filtros.

#### Scenario: Busca ignora acentos e maiúsculas
- GIVEN uma citação publicada com o trecho "educação pública"
- WHEN o visitante busca "EDUCACAO"
- THEN a citação aparece no resultado

#### Scenario: A busca considera trecho, contexto e nome
- GIVEN uma citação cujo parlamentar se chama "Fulana de Tal"
- WHEN o visitante busca "fulana"
- THEN as citações dessa parlamentar aparecem

#### Scenario: Filtro por parlamentar mostra cabeçalho
- GIVEN o filtro de parlamentar está ativo
- WHEN os resultados da busca são exibidos
- THEN aparece um cabeçalho com a foto oficial, o nome, partido-UF e o cargo (deputado ou senador)

#### Scenario: Filtro por UF
- **GIVEN** citações publicadas de parlamentares do DF e de SP
- **WHEN** o visitante escolhe a UF "DF · Distrito Federal"
- **THEN** só aparecem as citações de parlamentares do DF
- **AND** a lista de UFs oferece apenas as que têm citação publicada

#### Scenario: Só temas ativos no filtro
- GIVEN um tema desativado
- WHEN o visitante abre a lista de temas do filtro
- THEN o tema desativado não aparece como opção

#### Scenario: Busca sem filtro
- **WHEN** o visitante abre `/busca` sem nenhum filtro
- **THEN** vê o formulário com o campo de texto em destaque e, abaixo, as citações mais recentes

#### Scenario: Busca sem resultado
- **WHEN** os filtros não encontram nenhuma citação
- **THEN** a página diz que nada foi encontrado e oferece limpar os filtros

### Requirement: Paginação
O sistema MUST paginar os resultados de `/busca` em 20 citações por página, preservando os filtros
entre páginas.

#### Scenario: Página além do fim
- GIVEN a busca filtrada tem 2 páginas
- WHEN o visitante pede a página 9
- THEN o sistema mostra a última página existente

### Requirement: Cartão da citação
Cada citação MUST mostrar o trecho literal entre aspas, foto, nome, partido-UF, Casa, data da
fala (com hora quando conhecida), temas e links para a fonte oficial. A foto e o nome MUST levar à
página do parlamentar, cada tema MUST levar à página do tema, o partido à página do partido e a UF
à página do estado. O partido e a UF mostrados MUST ser os do parlamentar na época da fala.

#### Scenario: Fala da Câmara com vídeo da fala
- GIVEN uma citação da Câmara com vídeo oficial do trecho do orador
- WHEN o cartão é exibido
- THEN o link principal é "Assistir à fala" para o vídeo oficial da Câmara
- AND o vídeo da sessão completa aparece como link secundário

#### Scenario: Fala sem vídeo do trecho, com minutagem
- GIVEN uma citação sem vídeo do trecho, mas com posição conhecida no vídeo da sessão
- WHEN o cartão é exibido
- THEN o link abre o vídeo da sessão já na posição da fala e mostra a minutagem

#### Scenario: Fala do Senado
- GIVEN uma citação do Senado (sem hora nem vídeo informados pela fonte)
- WHEN o cartão é exibido
- THEN aparece só a data da fala e o link para o texto do pronunciamento

#### Scenario: Foto oficial indisponível
- GIVEN a foto oficial do parlamentar não carrega
- WHEN o cartão é exibido
- THEN aparecem as iniciais do nome no lugar da foto

#### Scenario: Ir para a página do parlamentar
- **WHEN** o visitante clica no nome ou na foto do parlamentar no cartão
- **THEN** abre a página `/parlamentar/{casa}/{id}-{nome}` desse parlamentar

#### Scenario: Ir para a página do tema
- **WHEN** o visitante clica no selo de um tema no cartão
- **THEN** abre a página `/tema/{identificador}` desse tema

#### Scenario: Parlamentar que trocou de partido
- **GIVEN** uma fala coletada quando o parlamentar era do partido A, que depois foi para o partido B
- **WHEN** o cartão dessa fala é exibido
- **THEN** ele mostra o partido A, com link para a página do partido A

### Requirement: Explicação da escolha
Quando o trecho foi escolhido por IA e ela deu uma justificativa, o cartão SHALL mostrá-la como
"Por que esta fala", identificada como análise automática aprovada por um editor.

#### Scenario: Escolhida por palavras-chave
- GIVEN uma citação escolhida pelo motor de palavras-chave
- WHEN o cartão é exibido
- THEN nenhuma explicação é mostrada

### Requirement: Privacidade do visitante
O feed MUST NOT exigir cadastro nem coletar dados do visitante. A preferência de tema (claro ou
escuro) e a lista de citações já vistas SHALL ficar só no navegador do visitante, sem ir ao servidor.
O site MAY enviar ao servidor eventos anônimos de abertura e de compartilhamento, sem identificador
nem cookie, que viram apenas totais diários.

#### Scenario: Troca de tema
- GIVEN um visitante sem preferência salva
- WHEN escolhe o tema escuro
- THEN o site passa a usar o tema escuro nas visitas seguintes daquele navegador
- AND nada é enviado ao servidor

#### Scenario: Evento de abertura
- **WHEN** o visitante abre uma citação
- **THEN** o navegador envia só o tipo de evento, a página e a origem
- **AND** nenhum cookie é criado no navegador do visitante

#### Scenario: Citações vistas
- **WHEN** o visitante lê citações no feed ou nos stories
- **THEN** a lista das que ele viu fica guardada só naquele navegador
- **AND** nenhum pedido ao servidor leva essa lista

### Requirement: Página Sobre
A página `/sobre` SHALL explicar como as citações são escolhidas, de onde vêm os dados (APIs e
documentos oficiais de cada Casa, com o que cada fonte fornece e o que não fornece), quem é
acompanhado agora e o que é medido sobre as visitas. As listas MUST refletir o cadastro atual: os
parlamentares ativos, separados por Casa, com partido-UF, e os temas e projetos de lei ativos.
Parlamentar ou tema com citação publicada MUST ter link para a sua página; os outros aparecem sem link.

#### Scenario: Parlamentar ativado no painel
- **GIVEN** o admin ativou um deputado que ainda não tem citação publicada
- **WHEN** alguém abre `/sobre`
- **THEN** o deputado aparece na lista da Câmara, sem link

#### Scenario: Tema desativado
- **GIVEN** um tema desativado no painel
- **WHEN** alguém abre `/sobre`
- **THEN** o tema não aparece na lista de temas acompanhados

#### Scenario: Fontes do Senado
- **WHEN** alguém lê a seção sobre as fontes
- **THEN** ela informa que o Senado não fornece hora da fala nem vídeo por pronunciamento

### Requirement: Home com carregar mais
A home MUST mostrar as publicações (citações publicadas e resultados de votação publicados) da mais recente
para a mais antiga, começando com 5. Um botão "Carregar mais" SHALL acrescentar as 5 seguintes abaixo das que
já estão na tela, sem voltar ao topo, até acabarem as publicações. O número carregado MUST ficar no endereço
(`/?mostrar=N`) e o botão MUST funcionar como link comum sem JavaScript.

#### Scenario: Primeira visita
- **GIVEN** 12 citações publicadas
- **WHEN** o visitante abre `/`
- **THEN** aparecem as 5 mais recentes e o botão "Carregar mais"

#### Scenario: Carregar mais
- **GIVEN** a home mostra 5 citações e o visitante rolou até o fim
- **WHEN** ele toca em "Carregar mais"
- **THEN** as citações 6 a 10 aparecem abaixo das 5 primeiras, sem a página voltar ao topo
- **AND** o foco do teclado vai para a primeira citação nova

#### Scenario: Fim da lista
- **GIVEN** 12 citações publicadas e a home mostrando 10
- **WHEN** o visitante toca em "Carregar mais"
- **THEN** aparecem as 12 e no lugar do botão aparece um aviso de que não há mais citações

#### Scenario: Valor fora do limite
- **WHEN** alguém abre `/?mostrar=abc` ou `/?mostrar=-3`
- **THEN** a home mostra as 5 primeiras

#### Scenario: Resultado conta como publicação
- **GIVEN** 4 citações publicadas e 2 resultados publicados
- **WHEN** o visitante abre `/`
- **THEN** aparecem as 5 publicações mais recentes, misturando citações e resultados, e o botão "Carregar mais"

### Requirement: Endereços antigos da home
Endereços da home com filtros de busca MUST redirecionar permanentemente para `/busca` com os mesmos
filtros. `/?pagina=N` sem filtros MUST redirecionar para a home mostrando as mesmas citações que
aquela página tinha até o fim dela.

#### Scenario: Busca compartilhada antes da mudança
- **WHEN** alguém abre `/?q=saude&pagina=2`
- **THEN** é redirecionado (308) para `/busca?q=saude&pagina=2`

#### Scenario: Página antiga sem filtro
- **WHEN** alguém abre `/?pagina=2`
- **THEN** é redirecionado (308) para `/?mostrar=40`
