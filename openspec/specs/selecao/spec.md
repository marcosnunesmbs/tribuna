# Seleção Specification

## Purpose
Escolher, em cada fala ainda não analisada, um trecho literal que mostre a posição do parlamentar
sobre um tema acompanhado, e enviá-lo à fila de aprovação. É a única etapa em que a IA atua.

## Scope
Incluído:
- Motores: palavras-chave (sem IA), Gemini e OpenRouter (por chave de API), Claude Code e
  Antigravity (ferramentas de linha de comando locais)
- Conferência literal do trecho e dos temas
- Análise em paralelo e tratamento de erros do motor

Fora do escopo:
- Quando e como a execução é disparada (ver `robo`)
- Aprovação humana (ver `moderacao`)

## Requirements

### Requirement: Quais falas são analisadas
Na execução normal, a seleção MUST analisar só falas sem análise e com transcrição, das mais
recentes para as mais antigas, até o limite configurado por execução (1 a 500), independentemente
do período da coleta. Na execução avulsa, as falas analisadas seguem a regra de elegibilidade da
execução avulsa. Sem nenhum tema ativo, a seleção MUST NOT analisar nada.

#### Scenario: Fala já analisada
- GIVEN uma fala já analisada
- WHEN a seleção de uma execução normal roda
- THEN a fala não é enviada ao motor

#### Scenario: Mais falas que o limite
- GIVEN 60 falas sem análise e limite 40
- WHEN a seleção roda
- THEN as 40 mais recentes são analisadas e as 20 restantes ficam para a próxima

### Requirement: Pedido à IA
Cada fala MUST ser analisada isoladamente: a IA recebe a transcrição de uma fala de um único
parlamentar (até 60 mil caracteres) e a lista de temas com nome, descrição, ementa e
palavras-chave. Na execução normal, a lista tem todos os temas ativos. Na execução avulsa com
filtro de tema, ela tem só os temas filtrados. A IA SHALL responder se há trecho relevante, o
trecho, os temas e o motivo.

#### Scenario: Nada relevante
- GIVEN uma fala só de cumprimentos e questões de ordem
- WHEN a IA responde que não há trecho relevante
- THEN a fala é marcada como analisada, com o motivo, e nenhuma citação é criada

#### Scenario: Execução avulsa com tema
- GIVEN os temas ativos são "Saúde", "Educação" e "PL 0000/2026 (fictício)"
- WHEN uma execução avulsa filtrada pelo tema "PL 0000/2026 (fictício)" analisa uma fala
- THEN a IA recebe só esse tema
- AND só esse tema pode ser aceito na resposta

### Requirement: Trecho literal
Um trecho MUST existir palavra por palavra na transcrição oficial, tolerando apenas diferenças de
espaço, quebra de linha e aspas em volta, e ter entre 60 e 450 caracteres. O texto gravado MUST
ser o da transcrição, nunca o da IA. Os temas MUST ser temas ativos; a IA MUST NOT criar temas.

#### Scenario: Trecho literal
- GIVEN a IA devolve um trecho idêntico à transcrição, com quebras de linha diferentes
- WHEN a resposta é conferida
- THEN a citação é criada com o texto exato da transcrição e o parágrafo de contexto

#### Scenario: Trecho alterado
- GIVEN a IA devolve um trecho com uma palavra, acento ou vírgula diferente
- WHEN a resposta é conferida
- THEN o sistema pede de novo uma vez, mostrando o trecho rejeitado
- AND se a segunda resposta também não for literal, a fala é marcada como analisada sem citação
- AND o descarte é contado como "não literal"

#### Scenario: Tema inexistente
- GIVEN a IA devolve um tema que não está entre os ativos
- WHEN a resposta é conferida
- THEN esse tema não é aceito

### Requirement: Resultado da análise
Um trecho aceito MUST virar citação pendente, com os temas, o motor e modelo usados e o motivo.
A seleção MUST NOT alterar citações já publicadas ou descartadas.

#### Scenario: Citação já decidida
- GIVEN a fala tem citação publicada
- WHEN a fala é analisada de novo
- THEN a citação publicada não muda

#### Scenario: Reanálise sem trecho
- GIVEN a fala tem citação pendente e a nova análise não encontra trecho
- WHEN a análise termina
- THEN a citação pendente antiga é removida

### Requirement: Motor de palavras-chave
O motor de palavras-chave MUST funcionar sem IA, escolhendo uma frase da transcrição que contenha
uma palavra-chave de tema ativo como palavra inteira, sem o cabeçalho taquigráfico.

#### Scenario: Palavra dentro de outra
- GIVEN o tema tem a palavra-chave "SUS"
- WHEN a fala contém apenas "SUSPENSÃO"
- THEN nenhuma frase é escolhida por esse tema

### Requirement: Disponibilidade dos motores
Motores por API MUST usar chaves definidas só no ambiente do servidor, nunca no banco. Motores de
linha de comando MUST rodar só fora de produção, salvo liberação explícita no ambiente.

#### Scenario: CLI em produção
- GIVEN o site roda em produção sem liberação
- WHEN o admin escolhe Claude Code
- THEN o motor aparece como indisponível

### Requirement: Erros do motor
Uma falha do motor (rede, cota, ferramenta ausente) MUST deixar a fala sem análise para a próxima
execução. Três erros seguidos MUST interromper a seleção.

#### Scenario: Chave inválida
- GIVEN a chave do Gemini é inválida
- WHEN a seleção roda
- THEN cada falha é registrada com a mensagem da API em uma linha
- AND após três erros seguidos a seleção para
- AND nenhuma fala é marcada como analisada

### Requirement: Análise em paralelo
A seleção SHALL analisar até N falas ao mesmo tempo (1 a 5, configurável), puxando de uma fila
única. As gravações MUST acontecer uma de cada vez. Com palavras-chave, a análise é sempre uma por
vez.

#### Scenario: Três em paralelo
- GIVEN paralelo 3 e 6 falas sem análise
- WHEN a seleção roda
- THEN até 3 falas aguardam a IA ao mesmo tempo
- AND as 6 citações resultantes são gravadas sem misturar dados entre falas

### Requirement: Teste do motor
O admin SHALL poder testar um motor e modelo com uma fala fictícia, sem gravar citação.

#### Scenario: Teste bem-sucedido
- WHEN o admin testa o motor configurado
- THEN o painel mostra o resultado (trecho, temas, motivo ou erro) e o tempo de resposta

### Requirement: Falas elegíveis na execução avulsa
Na execução avulsa, a seleção MUST considerar só falas com transcrição, no período e dos
parlamentares do filtro (quando houver), e MUST NOT analisar falas que já têm citação em qualquer
status. Falas nunca analisadas MUST entrar. Falas analisadas sem citação MUST entrar só quando houver
filtro de tema. A ordem e o limite são os da execução normal.

#### Scenario: Fala com citação pendente
- **GIVEN** uma fala com citação pendente sobre "Saúde"
- **WHEN** uma execução avulsa filtrada pelo tema "PL 0000/2026 (fictício)" roda no período dela
- **THEN** a fala não é enviada ao motor
- **AND** a citação pendente continua igual

#### Scenario: Tema novo em falas antigas
- **GIVEN** uma fala analisada antes de o tema "PL 0000/2026 (fictício)" existir, sem citação
- **WHEN** uma execução avulsa filtrada por esse tema roda no período dela
- **THEN** a fala é enviada ao motor
- **AND** se houver trecho literal, vira citação pendente com esse tema

#### Scenario: Só parlamentar
- **GIVEN** um parlamentar com uma fala nunca analisada e outra analisada sem citação
- **WHEN** uma execução avulsa só com esse parlamentar roda
- **THEN** só a fala nunca analisada é enviada ao motor

#### Scenario: Fala fora do período
- **GIVEN** uma fala nunca analisada de 10 dias antes do início do período
- **WHEN** uma execução avulsa roda
- **THEN** a fala não é enviada ao motor
