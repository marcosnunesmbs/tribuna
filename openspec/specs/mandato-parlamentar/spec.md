# mandato-parlamentar Specification

## Purpose

Mostrar no perfil do parlamentar os dados oficiais do mandato no ano corrente (presença, atividade, gastos,
comissões, cargos e recursos), buscados nas fontes públicas das Casas e guardados por pouco tempo.

## Requirements

### Requirement: Aba Mandato no perfil
A página do parlamentar SHALL ter a aba "Mandato" em `?aba=mandato`, para deputados e senadores com página no
Tribuna, em exercício ou não. A aba mostra os dados do ano corrente e, no fim, a fonte (Casa), a data dos dados e
o link para o perfil oficial do parlamentar na Casa.

#### Scenario: Abrir a aba
- **WHEN** o visitante clica em "Mandato" no perfil da deputada fictícia Maria Exemplo
- **THEN** a página mostra as seções do mandato do ano corrente, a fonte "Câmara dos Deputados" com a data dos dados e o link do perfil oficial

#### Scenario: Senador
- **WHEN** o visitante abre a aba Mandato do senador fictício João Exemplo
- **THEN** a página mostra as seções que o Senado publica e a fonte "Senado Federal"

### Requirement: Seções da aba Mandato
A aba SHALL mostrar, nesta ordem e só quando houver dado: presença, atividade do ano, cota parlamentar, verba de
gabinete e pessoal, emendas ao Orçamento, comissões e cargos, frentes parlamentares, recursos do mandato e "No
Tribuna". Seção sem dado da Casa MUST não aparecer, sem texto de lugar vazio.

#### Scenario: Senado sem emendas
- **WHEN** o visitante abre a aba Mandato de um senador
- **THEN** não há seção de emendas nem de frentes parlamentares

#### Scenario: Câmara completa
- **GIVEN** a Câmara publicou todos os dados do deputado fictício José Exemplo
- **WHEN** o visitante abre a aba Mandato
- **THEN** as nove seções aparecem na ordem definida

### Requirement: Presença
Para deputados, a seção de presença SHALL mostrar Plenário (dias) e comissões (reuniões), cada um com presenças,
ausências justificadas e ausências não justificadas, como a Câmara publica. Para senadores, MUST mostrar em quantas
das votações nominais do Plenário no ano ele votou, quantas em licença ou missão e quantas não compareceu, e as
licenças oficiais do ano, sem chamar isso de presença em sessão.

#### Scenario: Deputado
- **GIVEN** a Câmara publica 88 dias presentes, 3 ausências justificadas e 5 não justificadas no Plenário
- **WHEN** o visitante abre a aba Mandato
- **THEN** a seção mostra esses três números para o Plenário, com barra proporcional

#### Scenario: Senador pelas votações nominais
- **GIVEN** o Plenário do Senado teve 98 votações nominais no ano com o senador em exercício, e ele votou em 82, estava de licença ou missão em 4 e não compareceu a 12
- **WHEN** o visitante abre a aba Mandato
- **THEN** a seção diz "Votou em 82 de 98" e mostra 4 em licença ou missão e 12 não compareceu

### Requirement: Atividade e gastos
A seção de atividade SHALL mostrar propostas de autoria, relatorias, votações nominais e discursos do ano. A cota
parlamentar MUST mostrar o total gasto; na Câmara também o limite, o percentual e o gasto por mês, com destaque no
mês acima do limite mensal; no Senado, o gasto por categoria e os gastos fora da cota. Verba de gabinete mostra
valor e limite quando a Casa publica, e o número de pessoas do gabinete.

#### Scenario: Cota na Câmara
- **GIVEN** o deputado gastou R$ 495 mil de uma cota de R$ 589 mil
- **WHEN** o visitante abre a aba Mandato
- **THEN** a seção mostra 84%, a barra do total e uma barra por mês

#### Scenario: Cota no Senado
- **WHEN** o visitante abre a aba Mandato de um senador
- **THEN** a seção mostra o total e uma barra por categoria de despesa, sem limite nem meses

### Requirement: Emendas, comissões, cargos e recursos
Emendas (só Câmara) SHALL mostrar as maiores do ano com autorizado, empenhado e pago, e o link para a lista
completa no site da Câmara. Comissões mostram as atuais com titular ou suplente; cargos, os vigentes no ano. Frentes,
só o número. Recursos mostram o que a Casa publica entre salário, imóvel funcional, auxílio-moradia e viagens em
missão oficial.

#### Scenario: Emendas da Câmara
- **WHEN** o visitante abre a aba Mandato de um deputado com emendas no ano
- **THEN** cada emenda mostra autorizado, empenhado e pago e há um link "Todas as emendas" para o site da Câmara

### Requirement: No Tribuna
A seção "No Tribuna" SHALL mostrar, a partir dos dados do próprio Tribuna e sempre atualizados, o número de
citações publicadas, de votos em projetos acompanhados e de votos diferentes da orientação do partido.

#### Scenario: Contagens do Tribuna
- **GIVEN** o deputado fictício José Exemplo tem 14 citações publicadas e 9 votos, 2 deles contra o partido
- **WHEN** o visitante abre a aba Mandato
- **THEN** a seção mostra 14, 9 e 2, mesmo que os dados da Casa estejam guardados há horas

### Requirement: Busca ao abrir e cache de 12 horas
Os dados da Casa SHALL ser buscados quando alguém abre a aba e a cópia guardada tem mais de 12 horas ou não existe.
Com cópia de até 12 horas, a aba MUST usar a cópia sem consultar a Casa. Duas aberturas ao mesmo tempo do mesmo
parlamentar MUST gerar uma busca só. Abrir outras abas do perfil nunca consulta a Casa.

#### Scenario: Cópia recente
- **GIVEN** os dados do deputado foram buscados há 3 horas
- **WHEN** o visitante abre a aba Mandato
- **THEN** a página usa a cópia guardada e não faz requisição à Câmara

#### Scenario: Cópia vencida
- **GIVEN** os dados foram buscados há 13 horas
- **WHEN** o visitante abre a aba Mandato
- **THEN** o sistema busca de novo na Câmara, guarda a nova cópia e mostra os dados novos

#### Scenario: Outras abas
- **WHEN** o visitante abre a aba Votos ou um tema do perfil
- **THEN** nenhuma requisição é feita às Casas

### Requirement: Falha da Casa
Se a Casa não responder em até 8 segundos ou responder com erro, a aba SHALL mostrar a última cópia guardada com
a data dela e o aviso de que a Casa não respondeu; sem cópia, MUST mostrar um aviso com o link do perfil oficial.
Se só uma seção não puder ser lida, MUST esconder essa seção e mostrar as outras; nunca mostrar número de leitura
incerta.

#### Scenario: Casa fora do ar com cópia antiga
- **GIVEN** há uma cópia de ontem às 22:40 e a Câmara não responde
- **WHEN** o visitante abre a aba Mandato
- **THEN** a página mostra a cópia com "A Câmara não respondeu agora. Mostrando os dados de" e a data

#### Scenario: Casa fora do ar sem cópia
- **GIVEN** nunca houve busca e o Senado não responde
- **WHEN** o visitante abre a aba Mandato
- **THEN** a página mostra o aviso com o link do perfil oficial e a seção "No Tribuna"

#### Scenario: Página da Câmara mudou
- **GIVEN** a página do perfil da Câmara mudou e as emendas não podem ser lidas
- **WHEN** o sistema busca os dados
- **THEN** a seção de emendas não aparece, as outras aparecem e o servidor registra a falha no log

### Requirement: Dados que nunca são guardados
O sistema MUST NOT guardar nem mostrar CPF, nome civil, data de nascimento, endereço ou telefone do gabinete, chefe
de gabinete nem passaporte diplomático, mesmo quando a fonte os devolve.

#### Scenario: API devolve CPF
- **GIVEN** a API da Câmara devolve o CPF no cadastro do deputado
- **WHEN** o sistema guarda os dados do mandato
- **THEN** o JSON guardado não contém o CPF

### Requirement: Esqueleto da aba
Enquanto a Casa é consultada, a aba SHALL mostrar um esqueleto com as medidas das seções, e o resto do perfil
(cabeçalho e abas) MUST continuar visível.

#### Scenario: Primeira abertura do dia
- **GIVEN** não há cópia recente
- **WHEN** o visitante clica em "Mandato"
- **THEN** o cabeçalho e as abas continuam na tela e as seções aparecem como esqueleto até os dados chegarem
