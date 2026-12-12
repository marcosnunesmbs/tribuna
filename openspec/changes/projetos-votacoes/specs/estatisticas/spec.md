# Spec Delta

## MODIFIED Requirements

### Requirement: Contagem de aberturas
O sistema SHALL contar uma abertura quando a página de uma citação publicada, de um parlamentar, de
um tema, de um partido, de um estado, de um projeto acompanhado ou de uma votação de projeto acompanhado é
exibida no navegador. Recarregar a mesma página na mesma aba MUST NOT contar de novo.

#### Scenario: Recarregar
- **GIVEN** o visitante abriu `/citacao/c1`
- **WHEN** recarrega a página na mesma aba
- **THEN** o total não muda

#### Scenario: Robô de prévia
- **WHEN** o robô do WhatsApp busca `/citacao/c1` para montar a prévia
- **THEN** nenhuma abertura é contada

#### Scenario: Buscador
- **WHEN** o Googlebot renderiza `/citacao/c1`
- **THEN** nenhuma abertura é contada

#### Scenario: Página do projeto
- **WHEN** o visitante abre `/projeto/plp-10-2026` pela primeira vez na aba
- **THEN** uma abertura é contada para o projeto `plp-10-2026`
