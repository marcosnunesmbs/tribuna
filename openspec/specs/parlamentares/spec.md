# Parlamentares Specification

## Purpose
Definir quais deputados federais e senadores em exercício o robô acompanha.

## Scope
Incluído:
- Busca de parlamentares em exercício nas duas Casas
- Acompanhar, desativar e reativar parlamentares

Fora do escopo:
- Cadastro manual de dados pessoais além dos fornecidos pelas APIs oficiais

## Requirements

### Requirement: Busca nas duas Casas
O admin SHALL buscar parlamentares em exercício por nome, com pelo menos 3 letras, recebendo
resultados da Câmara e do Senado lado a lado, com foto oficial, partido e UF.

#### Scenario: Busca curta
- WHEN o admin busca "ab"
- THEN nenhuma consulta é feita

#### Scenario: API fora do ar
- GIVEN a API do Senado não responde
- WHEN o admin busca um nome
- THEN os resultados da Câmara aparecem
- AND o Senado mostra que não foi possível consultar agora

#### Scenario: Sem resultado
- WHEN nenhum deputado em exercício tem o nome buscado
- THEN aparece "Nenhum deputado em exercício com esse nome."

### Requirement: Acompanhar
Acompanhar um parlamentar MUST registrá-lo como ativo, identificado pela Casa e pelo id oficial,
para entrar na próxima coleta. Acompanhar de novo MUST NOT duplicar.

#### Scenario: Acompanhar
- WHEN o admin acompanha uma deputada
- THEN ela aparece na lista de acompanhados e entra na próxima execução

### Requirement: Desativar não apaga
Remover um parlamentar MUST apenas desativá-lo. As citações publicadas dele MUST continuar no feed.

#### Scenario: Desativar
- GIVEN um senador com citações publicadas
- WHEN o admin o desativa
- THEN a coleta deixa de buscar as falas dele
- AND as citações publicadas continuam no feed
