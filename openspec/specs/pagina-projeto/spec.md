# pagina-projeto Specification

## Purpose

Dar a cada projeto acompanhado (PL, PLP, PEC e afins) uma página pública com o que ele é, por onde passou nas
duas Casas, o resultado das votações e como votou cada partido e cada parlamentar, sempre com link oficial.

## Requirements

### Requirement: Projeto acompanhado
Só projetos que o admin marcou como "acompanhar" SHALL ter página pública e aparecer em `/projetos`. Projeto
não acompanhado MUST responder "não encontrado" (404), mesmo com votações gravadas.

#### Scenario: Projeto não acompanhado
- **GIVEN** o PL 30/2026 foi votado e coletado, mas não está acompanhado
- **WHEN** o visitante abre `/projeto/pl-30-2026`
- **THEN** recebe 404

### Requirement: Endereço do projeto
A página do projeto SHALL ficar em `/projeto/{sigla}-{numero}-{ano}`, em minúsculas (`/projeto/pec-26-2026`).
Sigla em maiúsculas MUST redirecionar com 308 para o endereço em minúsculas. A votação SHALL ficar em
`/projeto/{slug}/votacao/{casa}-{id oficial}`.

#### Scenario: Maiúsculas
- **WHEN** o visitante abre `/projeto/PEC-26-2026`
- **THEN** é redirecionado com 308 para `/projeto/pec-26-2026`

### Requirement: Lista de projetos
`/projetos` SHALL listar os projetos acompanhados com Casa(s), sigla/número/ano, apelido ou ementa, situação e
a barra do placar da última votação principal. A aba padrão "Em votação" MUST mostrar os que estão na pauta
hoje ou tiveram votação principal nos últimos 7 dias; as outras são "Votados" e "Todos", com filtro por Casa,
tipo e tema.

#### Scenario: Na pauta hoje
- **GIVEN** um projeto acompanhado está na pauta da Câmara hoje e ainda não foi votado
- **WHEN** o visitante abre `/projetos`
- **THEN** ele aparece em "Em votação" com a marca "na pauta hoje" e sem barra de placar

### Requirement: Conteúdo da página do projeto
A página SHALL mostrar a sigla, o número e o ano, o apelido, o resumo do Tribuna (quando houver), a ementa
oficial, a Casa de origem, a situação atual em cada Casa, a linha do tempo das votações principais nas duas
Casas e links para o inteiro teor e para as páginas oficiais.

#### Scenario: Projeto que passou pelas duas Casas
- **GIVEN** um projeto apresentado no Senado, aprovado lá e depois votado em 1º turno na Câmara
- **WHEN** o visitante abre a página dele
- **THEN** a linha do tempo mostra a apresentação, a aprovação no Senado e o 1º turno na Câmara, com as datas

### Requirement: Resumo separado da ementa
O resumo do projeto MUST ser escrito ou aprovado pelo admin e MUST aparecer rotulado como resumo do Tribuna,
separado da ementa oficial, que aparece sempre inteira e sem alteração. Sem resumo aprovado, a página mostra só
o apelido e a ementa.

#### Scenario: Sem resumo
- **GIVEN** um projeto acompanhado sem resumo
- **WHEN** o visitante abre a página
- **THEN** aparecem o apelido e a ementa oficial, sem bloco de resumo

### Requirement: Resultado nas duas Casas
Para cada Casa, a página SHALL mostrar a última votação principal: resultado (aprovada ou rejeitada), turno,
data, placar com números escritos e uma barra Sim/Abstenção/Outros/Ausentes/Não com a linha do quórum exigido.
Votação simbólica SHALL aparecer como "votação simbólica, sem registro individual".

#### Scenario: PEC aprovada
- **GIVEN** uma PEC aprovada na Câmara com 356 Sim, 116 Não e 3 abstenções
- **WHEN** o visitante abre a página
- **THEN** vê "Aprovada", os três números e a linha do quórum de 308

### Requirement: Todas as votações
A página SHALL listar todas as votações do projeto, agrupadas por Casa e tipo, da mais recente para a mais
antiga; as de destaque ou emenda e as de procedimento MUST vir recolhidas, cada tipo num grupo próprio. Cada uma mostra a descrição oficial, o resultado, o placar se
nominal e o link para o explorador só quando há votos guardados (texto principal, redação final, a classificar).

#### Scenario: Muitas votações
- **GIVEN** um projeto com 28 votações, 20 delas de procedimento e 5 de destaque ou emenda
- **WHEN** o visitante abre "Todas as votações"
- **THEN** vê as 3 restantes abertas, as 5 de destaque num grupo recolhido e as 20 de procedimento em outro

### Requirement: Explorador por voto e por partido
A página da votação nominal SHALL mostrar o hemiciclo da Casa com uma marca por cadeira, colorida pelo voto,
agrupado por voto ou por partido, e uma tabela por partido com a orientação, a barra dos votos, o total de Sim
e Não e o percentual que seguiu a orientação (só quando houve orientação Sim ou Não).

#### Scenario: Destacar um partido
- **WHEN** o visitante escolhe um partido na tabela
- **THEN** as cadeiras dos outros partidos ficam apagadas e a linha do partido fica marcada

### Requirement: Explorador por parlamentar
A votação nominal SHALL ter a visão "Por deputado" (Câmara) ou "Por senador" (Senado) com todos os
parlamentares da votação, acompanhados ou não no Tribuna: foto oficial (ou iniciais), nome, partido e UF,
agrupados pelo voto e em ordem alfabética, cada um com link para o perfil quando houver.

#### Scenario: Lista completa
- **GIVEN** uma votação da Câmara com 476 votos e 37 ausentes
- **WHEN** o visitante abre "Por deputado"
- **THEN** vê os 513 nomes, divididos em Sim, Não, Abstenção, Outros e Ausentes, com a contagem de cada grupo

### Requirement: Filtros do explorador
O explorador SHALL filtrar por voto, por partido, por UF e pelo nome (sem diferenciar acentos nem maiúsculas),
com os filtros valendo juntos nas três visões. Escolher o partido na tabela ou no filtro MUST ser a mesma
escolha.

#### Scenario: Partido e estado
- **WHEN** o visitante escolhe o partido A e a UF SP
- **THEN** a lista mostra só os deputados do partido A por SP, agrupados pelo voto, e a contagem filtrada

#### Scenario: Busca sem acento
- **WHEN** o visitante busca "joao"
- **THEN** aparece "João Exemplo"

### Requirement: Cores do voto
As cores dos votos MUST ser as mesmas em todo o site (Sim azul, Não vermelho, abstenção, outros e ausentes em
cinzas) e MUST NOT usar as cores das Casas. Todo gráfico MUST trazer os números escritos ao lado, para que a
cor nunca seja a única informação.

#### Scenario: Leitor com daltonismo
- **WHEN** alguém que não distingue azul de vermelho olha a barra do placar
- **THEN** lê os números de Sim e Não escritos ao lado de cada parte

### Requirement: O que disseram
A página do projeto SHALL listar as citações publicadas que mencionam o projeto (pela sigla e número ou pelo
apelido) ou que o admin ligou a ele, como no feed.

#### Scenario: Citação que cita a PEC
- **GIVEN** uma citação publicada que diz "a PEC 7 vai ..."
- **WHEN** o visitante abre a página da PEC 7/2026
- **THEN** a citação aparece em "O que disseram"

### Requirement: Gestão do projeto pelo admin
Em `/admin/projetos` o admin SHALL ver os projetos descobertos pela coleta (com o número de votações), marcar
ou desmarcar "acompanhar", editar apelido e resumo, ligar o projeto a temas ativos do Tribuna e corrigir a
votação principal. Desmarcar "acompanhar" MUST tirar a página do ar sem apagar dados.

#### Scenario: Deixar de acompanhar
- **GIVEN** um projeto acompanhado com página pública
- **WHEN** o admin desmarca "acompanhar"
- **THEN** a página passa a responder 404 e as votações continuam gravadas

### Requirement: Temas sugeridos pela IA
Cada projeto descoberto SHALL ser classificado pelo motor do robô (o mesmo da seleção de falas), que escolhe
entre os temas ativos, orientado pelo nome, descrição e palavras-chave de cada um, a partir da sigla, ementa e
apelido. Quando nenhum tema ativo servir, a IA MAY sugerir um tema novo (nome, descrição e palavras-chave). A
sugestão SHALL ficar guardada no projeto e só valer depois do admin: os temas sugeridos vêm marcados no
formulário, e o tema novo só é criado (ativo) e ligado ao projeto quando o admin salva o projeto como
acompanhado com a opção de criar o tema marcada. O admin MAY editar o tema sugerido antes ou recusá-lo, e pedir
a classificação de novo. Com o motor palavras-chave, só os temas cujas palavras aparecem na ementa, sem tema novo.

#### Scenario: Tema existente
- **GIVEN** um projeto sobre planos de saúde e o tema ativo Saúde
- **WHEN** a coleta o descobre
- **THEN** ele fica com a sugestão "Saúde", marcada no formulário do admin, e nada aparece em público

#### Scenario: Tema novo aprovado
- **GIVEN** um projeto sobre economia digital e nenhum tema ativo adequado
- **WHEN** a IA sugere o tema "Economia digital" e o admin salva o projeto como acompanhado com a opção marcada
- **THEN** o tema "Economia digital" é criado ativo e o projeto fica ligado a ele

#### Scenario: Tema novo recusado
- **WHEN** o admin desmarca a opção de criar o tema e salva
- **THEN** nenhum tema é criado

### Requirement: Fala ligada ao projeto
A seleção de falas SHALL receber, junto com os temas, os projetos acompanhados (sigla e número, apelido, resumo do
Tribuna e ementa) e MAY ligar a citação aos que o trecho trata de fato. Uma fala só sobre um projeto, sem tema,
SHALL virar citação. O texto que cita o número ou o apelido SHALL ligar a citação ao projeto mesmo sem IA. O vínculo
vai para a fila do admin, que pode tirar ou pôr projetos antes de publicar.

#### Scenario: Fala sem número
- **GIVEN** a PEC 26/2026 acompanhada com o apelido "PEC do ajuste fiscal"
- **WHEN** uma fala diz "essa PEC corta o reajuste dos servidores" e a IA a liga à PEC
- **THEN** a citação pendente mostra a PEC na fila e, publicada, aparece em "O que disseram" com a etiqueta do projeto

#### Scenario: Só projeto, sem tema
- **WHEN** o trecho trata só da PEC acompanhada e de nenhum tema ativo
- **THEN** a citação é criada, ligada à PEC e sem tema

### Requirement: Projeto na página do tema
Projetos acompanhados ligados a um tema SHALL aparecer na página desse tema, numa seção própria de projetos.

#### Scenario: Tema Saúde
- **GIVEN** um projeto acompanhado ligado ao tema Saúde
- **WHEN** o visitante abre a página do tema Saúde
- **THEN** o projeto aparece na seção de projetos
