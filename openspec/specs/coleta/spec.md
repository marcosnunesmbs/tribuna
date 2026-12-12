# Coleta Specification

## Purpose
Buscar nas APIs oficiais da Câmara e do Senado as falas dos parlamentares acompanhados, com a
transcrição oficial e os links para texto, sessão e vídeo, e guardá-las para a seleção.

## Scope
Incluído:
- Leitura dos discursos de plenário por parlamentar ativo, num período em dias
- Links da fala: texto oficial, sessão, vídeo do trecho, vídeo da sessão com minutagem
- Gravação idempotente das falas e sinalização das que precisam de análise

Fora do escopo:
- Escolha do trecho (ver `selecao`)
- Comissões e vídeo do Senado (planejados)

## Requirements

### Requirement: Fonte e recorte
A coleta MUST ler apenas os parlamentares ativos, nas APIs oficiais da Casa de cada um. Na execução
normal, ela lê todos os ativos nos últimos N dias informados pela execução. Na execução avulsa, lê
só os parlamentares ativos do filtro, no período de/até informado. Cada discurso devolvido pela API
vira uma fala de um único orador, com a transcrição oficial.

#### Scenario: Parlamentar desativado
- GIVEN um parlamentar desativado no painel
- WHEN a coleta roda
- THEN as falas dele não são buscadas

#### Scenario: Parecer e fala vazia
- GIVEN um discurso do tipo parecer, ou sem transcrição
- WHEN a coleta roda
- THEN ele não é gravado

#### Scenario: Recorte da execução avulsa
- GIVEN 40 parlamentares ativos e uma execução avulsa com 2 deles, de 01/02 a 31/03
- WHEN a coleta roda
- THEN só as falas desses 2 parlamentares, de 01/02 a 31/03, são buscadas
- AND o partido e a UF são conferidos só para esses 2

### Requirement: Gravação idempotente
Cada fala MUST ter um código oficial único. Rodar a coleta de novo MUST NOT duplicar falas: a fala
existente é atualizada.

#### Scenario: Fala nova
- GIVEN uma fala que ainda não existe no banco
- WHEN a coleta a grava
- THEN ela fica sem análise e é contada como nova

#### Scenario: Transcrição corrigida pela Casa
- GIVEN uma fala já analisada
- WHEN a coleta encontra a mesma fala com transcrição diferente
- THEN a transcrição é atualizada e a fala volta a ficar sem análise

#### Scenario: Fala igual
- GIVEN uma fala já analisada e com a mesma transcrição
- WHEN a coleta roda
- THEN só os links são atualizados e a análise é mantida
- AND ela não é contada como nova

### Requirement: Partido e UF
A coleta MUST conferir, para cada parlamentar ativo, o partido e a UF atuais na API da Casa e
atualizar o cadastro quando mudarem, registrando a troca no log da execução; o nome MUST NOT ser
alterado. Cada fala MUST guardar o partido e a UF do parlamentar no momento da primeira gravação, e
esses valores MUST NOT mudar em coletas posteriores. Falha na conferência MUST NOT impedir a coleta
das falas.

#### Scenario: Troca de partido
- **GIVEN** um deputado cadastrado no partido A que a Câmara agora informa no partido B
- **WHEN** a coleta roda
- **THEN** o cadastro passa para o partido B e o log registra "partido/UF atualizado de A-UF para B-UF"
- **AND** as falas já gravadas continuam com o partido A e as novas entram com o partido B

#### Scenario: API do parlamentar fora do ar
- **WHEN** a consulta de partido e UF falha
- **THEN** a coleta registra um aviso e segue buscando as falas desse parlamentar

### Requirement: Links da fala na Câmara
Para falas da Câmara, a coleta SHALL associar a sessão de plenário pela data e hora, o link das
notas taquigráficas da própria fala (ou, sem ele, a busca do dia), o link do Diário e o vídeo
da sessão.

#### Scenario: Notas taquigráficas ainda não localizadas
- GIVEN a busca das notas não encontra a fala pela hora
- WHEN a fala é gravada
- THEN o link de texto aponta para a busca de discursos do orador naquele dia

### Requirement: Vídeo do trecho
Para falas da Câmara, a coleta SHALL procurar na página da sessão o vídeo oficial cortado por
orador, casando pelo nome do parlamentar (sem diferenciar acentos e maiúsculas) e pela hora mais
próxima, com no máximo 10 minutos de diferença.

#### Scenario: Dois trechos do mesmo orador
- GIVEN a sessão tem trechos da mesma parlamentar às 20:38 e às 21:02
- WHEN a API informa a fala às 21:00
- THEN o trecho das 21:02 é associado

#### Scenario: Trecho ainda não publicado
- GIVEN a Câmara ainda não publicou os vídeos por orador da sessão
- WHEN a coleta roda
- THEN a fala fica sem vídeo do trecho
- AND uma coleta posterior preenche o link

### Requirement: Minutagem no vídeo da sessão
A coleta SHALL calcular a posição da fala no vídeo da sessão pelo horário, usando a hora exata do
trecho quando houver. Se o vídeo gravado tiver perdido mais de 1 minuto da transmissão, ou a fala
cair fora do vídeo, a posição MUST ficar desconhecida em vez de errada.

#### Scenario: Vídeo com cortes
- GIVEN o vídeo gravado é 12 minutos mais curto que a transmissão
- WHEN a coleta calcula a minutagem
- THEN a fala fica sem minutagem, com o link para a sessão completa

### Requirement: Senado
Para falas do Senado, a coleta MUST buscar o texto integral oficial do pronunciamento e gravar a
data com a hora de abertura da sessão, marcando que a hora da fala não é conhecida.

#### Scenario: Fala do Senado
- WHEN uma fala do Senado é gravada
- THEN ela não tem vídeo nem minutagem
- AND o link de texto aponta para a página do pronunciamento

### Requirement: Falhas de rede
A coleta SHOULD tolerar falhas pontuais nas páginas auxiliares (notas, vídeo, página da sessão),
gravando a fala sem o link que falhou.

#### Scenario: Página do vídeo fora do ar
- GIVEN a página do vídeo da sessão não responde
- WHEN a fala é gravada
- THEN ela é gravada sem minutagem
