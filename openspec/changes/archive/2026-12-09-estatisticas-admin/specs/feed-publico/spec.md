# Spec Delta

## MODIFIED Requirements

### Requirement: Privacidade do visitante
O feed MUST NOT exigir cadastro nem coletar dados do visitante. A preferência de tema (claro ou
escuro) SHALL ficar só no navegador do visitante. O site MAY enviar ao servidor eventos anônimos de
abertura e de compartilhamento, sem identificador nem cookie, que viram apenas totais diários.

#### Scenario: Troca de tema
- GIVEN um visitante sem preferência salva
- WHEN escolhe o tema escuro
- THEN o site passa a usar o tema escuro nas visitas seguintes daquele navegador
- AND nada é enviado ao servidor

#### Scenario: Evento de abertura
- **WHEN** o visitante abre uma citação
- **THEN** o navegador envia só o tipo de evento, a página e a origem
- **AND** nenhum cookie é criado no navegador do visitante
