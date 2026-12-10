# Temas Specification

## Purpose
Manter a lista de temas e projetos de lei acompanhados, que orienta a seleção de trechos e os
filtros do feed.

## Scope
Incluído:
- Criar, editar, desativar e reativar temas
- Tipos: tema geral e projeto de lei (com ementa e link)

Fora do escopo:
- Reprocessar falas antigas ao criar tema (planejado)

## Requirements

### Requirement: Cadastro de tema
O admin SHALL criar e editar temas com nome, tipo (tema ou projeto), palavras-chave e descrição
opcional; projetos MAY ter ementa e link. Nome e ao menos uma palavra-chave MUST ser informados.
O identificador (slug) é gerado do nome sem acentos e MUST ser único.

#### Scenario: Tema novo
- WHEN o admin cria o tema "Educação Pública" com palavras-chave
- THEN o tema fica ativo com o identificador `educacao-publica`

#### Scenario: Sem palavras-chave
- WHEN o admin salva um tema sem palavras-chave
- THEN o sistema recusa e indica o campo

#### Scenario: Identificador repetido
- GIVEN já existe o tema `saude`
- WHEN o admin cria outro com o mesmo identificador
- THEN o sistema recusa como duplicado

#### Scenario: Link inválido
- GIVEN um projeto com link que não começa com http(s)
- WHEN o admin salva
- THEN o link é ignorado

### Requirement: Desativar não apaga
Remover um tema MUST apenas desativá-lo. Citações já publicadas com o tema MUST continuar no
feed. Temas inativos MUST NOT ser oferecidos à seleção nem aos filtros do feed.

#### Scenario: Tema desativado
- GIVEN o tema `saude` tem citações publicadas
- WHEN o admin desativa o tema
- THEN as citações continuam no feed
- AND a próxima seleção não usa mais o tema

#### Scenario: Reativar
- WHEN o admin reativa um tema
- THEN ele volta à seleção e aos filtros
