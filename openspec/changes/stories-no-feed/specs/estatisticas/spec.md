# Spec Delta

## MODIFIED Requirements

### Requirement: Origem da abertura
Cada abertura MUST ser atribuída a uma origem: a rede da marca `de` do link (WhatsApp, Telegram, X,
Bluesky, Facebook, nativo, link copiado); senão, "stories" quando a citação foi aberta no leitor de
stories do feed; senão, pelo site de onde o visitante veio, a rede social conhecida, "busca",
"interna" (outra página do Tribuna) ou "outro site"; sem nenhuma informação, "direto".

#### Scenario: Link do WhatsApp
- **WHEN** alguém abre `/citacao/c1?de=wa`
- **THEN** a abertura conta para a origem WhatsApp

#### Scenario: Vindo do Google
- **WHEN** alguém chega a `/citacao/c1` a partir de uma busca no Google
- **THEN** a abertura conta para a origem "busca"

#### Scenario: Aberta nos stories
- **WHEN** a citação c1 fica 2 segundos na tela do leitor de stories
- **THEN** conta uma abertura de c1 com a origem "stories"
- **AND** o painel mostra "Stories" entre as origens das aberturas

#### Scenario: Passou rápido nos stories
- **WHEN** a citação c1 aparece no leitor e o visitante avança antes de 2 segundos
- **THEN** nenhuma abertura de c1 é contada
