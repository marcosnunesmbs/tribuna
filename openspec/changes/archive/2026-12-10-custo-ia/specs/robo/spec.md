# Spec Delta

## ADDED Requirements

### Requirement: Custo no histórico de execuções
O histórico de execuções no painel SHALL mostrar o custo de cada execução em US$ (soma das chamadas
à IA dela) e indicar quando parte das chamadas ficou sem preço.

#### Scenario: Execução com Gemini
- **WHEN** uma execução com Gemini termina
- **THEN** a linha dela no histórico mostra o custo somado das chamadas

#### Scenario: Execução sem IA paga
- **WHEN** a execução usou palavras-chave ou não analisou nenhuma fala
- **THEN** a coluna de custo mostra "—"
