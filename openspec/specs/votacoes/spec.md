# votacoes Specification

## Purpose

Coletar dos dados abertos da Câmara e do Senado as votações do Plenário, com o voto de cada parlamentar, a
orientação das bancadas e a situação dos projetos, ligadas ao projeto certo e prontas para as páginas públicas.

## Requirements

### Requirement: Só o Plenário
A coleta SHALL buscar apenas votações do Plenário da Câmara e do Plenário do Senado. Votações de comissões e
de sessões do Congresso MUST NOT ser gravadas.

#### Scenario: Votação de comissão
- **GIVEN** a Câmara publicou hoje uma votação da Comissão de Finanças e uma do Plenário
- **WHEN** a coleta de votações roda
- **THEN** só a do Plenário é gravada

### Requirement: Votação gravada uma vez
Cada votação MUST ser identificada pela Casa e pelo id oficial. Coletar de novo o mesmo período MUST NOT
duplicar votação, voto ou orientação; dados que a Casa corrigiu SHALL ser atualizados.

#### Scenario: Coleta repetida
- **GIVEN** a votação `camara:1000-10` já foi gravada com 480 votos
- **WHEN** a coleta da noite repassa os últimos 3 dias
- **THEN** continua existindo uma votação `camara:1000-10` com 480 votos

### Requirement: Voto de cada parlamentar
Para votação nominal do texto principal, da redação final ou ainda "a classificar", o sistema SHALL gravar, de cada parlamentar, a Casa, o id oficial, o nome, o partido e
a UF informados na votação (os da época, nunca reescritos), o voto como veio da Casa e o voto normalizado em
sim, não, abstenção, obstrução, ausente ou outro.

#### Scenario: Códigos do Senado
- **GIVEN** uma votação do Senado com os códigos Sim, Não, MIS, NCom, P-NRV e "Presidente (art. 51 RISF)"
- **WHEN** ela é gravada
- **THEN** MIS e NCom viram ausente, P-NRV e Presidente viram outro, e o código original fica guardado

#### Scenario: Destaque nominal
- **GIVEN** uma votação nominal de destaque ("Mantido o texto. Sim: 358; Não: 122")
- **WHEN** ela é gravada
- **THEN** ficam a votação, a descrição oficial e o placar, sem votos individuais nem orientações

#### Scenario: Troca de partido depois
- **GIVEN** o deputado fictício João Exemplo votou pelo partido A e depois mudou para o partido B
- **WHEN** a votação antiga é exibida
- **THEN** ela mostra o partido A

### Requirement: Votação simbólica
Votação sem lista de votos (simbólica) SHALL ser gravada com o resultado e a descrição oficial, marcada como
não nominal, sem votos individuais.

#### Scenario: Simbólica
- **GIVEN** a Câmara aprovou um requerimento em votação simbólica
- **WHEN** a coleta grava a votação
- **THEN** ela fica como aprovada, não nominal, sem votos

### Requirement: Placar
O placar (sim, não, abstenção, obstrução, outros, ausentes) SHALL ser contado a partir dos votos gravados.
Quando a Casa só informa os totais (votação secreta do Senado), o sistema SHALL usar os totais informados.

#### Scenario: Totais nulos no Senado
- **GIVEN** uma votação aberta do Senado chega com os totais vazios e 81 votos
- **WHEN** ela é gravada
- **THEN** o placar é a contagem dos 81 votos

### Requirement: Ausentes da Câmara
Para votação nominal da Câmara, o sistema SHALL registrar como ausentes os deputados em exercício no dia que
não aparecem na lista de votos, com o partido e a UF do cadastro da Câmara naquele momento.

#### Scenario: 37 ausentes
- **GIVEN** 513 deputados em exercício e 476 votos na votação
- **WHEN** ela é gravada
- **THEN** a votação tem 513 parlamentares, 37 deles como ausentes

### Requirement: Orientação das bancadas
Para votação da Câmara, o sistema SHALL gravar a orientação de cada bancada (partido, bloco, federação,
Governo, Oposição, Maioria, Minoria) como veio, e SHALL saber a quais partidos a orientação de bloco ou
federação se aplica. Orientação vazia SHALL ser tratada como "liberou".

#### Scenario: Orientação de federação
- **GIVEN** a federação fictícia "Fdr A-B" orientou Sim
- **WHEN** o explorador mostra os partidos A e B
- **THEN** os dois aparecem com orientação Sim

### Requirement: Projeto da votação
Cada votação MUST ser ligada a um projeto identificado por sigla, número e ano. Quando a Casa registra a
votação sob outro projeto (apensado) e a descrição oficial cita o projeto votado, o sistema SHALL ligar a
votação ao projeto citado na descrição.

#### Scenario: Projeto apensado
- **GIVEN** a Câmara registrou sob a PEC 100/2015 uma votação cuja descrição diz "Aprovada... a Proposta de
  Emenda à Constituição nº 7, de 2026"
- **WHEN** a votação é gravada
- **THEN** ela fica ligada à PEC 7/2026

### Requirement: Um projeto nas duas Casas
Votações da Câmara e do Senado sobre a mesma sigla, número e ano SHALL ficar no mesmo projeto.

#### Scenario: Projeto que passou pelas duas Casas
- **GIVEN** a PLP 10/2026 foi votada no Senado e depois na Câmara
- **WHEN** as duas votações são gravadas
- **THEN** o projeto PLP 10/2026 tem as duas votações, cada uma com a sua Casa

### Requirement: Tipo da votação
Cada votação SHALL receber um tipo pela descrição oficial: principal (o texto do projeto, substitutivo ou
emendas da outra Casa), destaque ou emenda, procedimento (urgência, retirada de pauta, adiamento, encerramento
de discussão, dispensa de interstício), redação final, ou "a classificar" quando nenhuma regra servir.

#### Scenario: Requerimento de urgência
- **WHEN** chega a votação "Aprovado, por unanimidade, o Requerimento de Urgência (Art. 155 do RICD)"
- **THEN** ela fica como procedimento

#### Scenario: Texto principal
- **WHEN** chega a votação "Aprovado o Substitutivo ao Projeto de Lei nº 50, de 2026, ressalvados os destaques"
- **THEN** ela fica como principal

### Requirement: Votos só do texto principal e da redação final
Destaques, emendas e procedimentos SHALL ficar só com a descrição oficial e o placar, porque as APIs não dizem o
que cada destaque mantém ou suprime. Quando o admin muda o tipo de uma votação nominal para principal ou redação
final, o sistema SHALL buscar os votos e as orientações dela na Casa; quando muda para destaque ou procedimento,
SHALL apagar os votos e orientações guardados dela.

#### Scenario: Destaque corrigido para principal
- **GIVEN** uma votação nominal classificada como destaque, sem votos guardados
- **WHEN** o admin a marca como texto principal
- **THEN** os votos e as orientações dela são buscados na Casa e o explorador passa a existir

### Requirement: Correção pelo admin
O admin SHALL poder mudar o tipo de uma votação e marcar qual é a votação principal de um projeto em cada Casa
e turno. A escolha do admin MUST prevalecer sobre a regra e MUST NOT ser desfeita por uma nova coleta.

#### Scenario: Admin corrige
- **GIVEN** a regra classificou uma votação como "a classificar"
- **WHEN** o admin a marca como principal e a coleta roda de novo
- **THEN** ela continua principal

### Requirement: Quórum e turno
Cada votação principal SHALL guardar o turno (quando houver) e o quórum exigido pela Casa para o tipo do
projeto: PEC 3/5 dos membros (308 na Câmara, 49 no Senado), PLP maioria absoluta (257 e 41), demais maioria
dos presentes.

#### Scenario: PEC na Câmara
- **WHEN** uma votação principal de PEC da Câmara é gravada
- **THEN** o quórum exigido é 308

### Requirement: Pauta do dia
O sistema SHALL ler a pauta do Plenário das duas Casas do dia e marcar os projetos nela como "na pauta hoje",
criando o projeto quando ainda não existir. A marca MUST valer só para aquele dia.

#### Scenario: Projeto na pauta
- **GIVEN** o PL 20/2026 está na pauta do Plenário da Câmara hoje
- **WHEN** a rotina da pauta roda
- **THEN** o projeto aparece como "na pauta hoje" até o fim do dia

### Requirement: Situação do projeto
Uma vez por dia, para projetos acompanhados que não terminaram a tramitação, o sistema SHALL atualizar a
situação em cada Casa (por exemplo "Aguardando sanção", "Remetida à Câmara", "Arquivada") a partir dos
dados oficiais.

#### Scenario: Projeto promulgado
- **GIVEN** um projeto acompanhado com situação "Aguardando promulgação"
- **WHEN** a Casa publica a nova situação e a rotina diária roda
- **THEN** a página do projeto mostra a nova situação

### Requirement: Agendamento da coleta
A coleta de votações SHALL rodar sozinha: a cada 10 minutos enquanto houver sessão deliberativa em andamento
em uma das Casas, e uma vez por noite repassando os últimos 3 dias. Ela MUST rodar uma por vez e MUST NOT
esperar nem bloquear uma execução do robô de falas.

#### Scenario: Robô de falas rodando
- **GIVEN** o robô de falas está no meio de uma análise
- **WHEN** chega a hora da coleta de votações
- **THEN** a coleta de votações roda mesmo assim

### Requirement: Falha da fonte
Se a API de uma Casa falhar, a coleta MUST registrar o erro e seguir com a outra Casa, sem apagar nada do que
já estava gravado.

#### Scenario: Senado fora do ar
- **GIVEN** a API do Senado responde com erro
- **WHEN** a coleta roda
- **THEN** as votações da Câmara são gravadas e o histórico mostra o erro do Senado

### Requirement: Acompanhamento no painel
O painel do robô SHALL ter uma aba de votações com o histórico de cada coleta (início, fim, Casa, votações
novas, votos gravados, erros) e um botão para coletar agora um período de até 30 dias.

#### Scenario: Coletar agora
- **WHEN** o admin pede a coleta dos últimos 7 dias
- **THEN** a coleta roda e aparece no histórico com os contadores
