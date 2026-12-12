# Spec Delta

## MODIFIED Requirements

### Requirement: Menu público fixo
Toda página pública SHALL ter um menu com Início (`/`), Busca (`/busca`), Projetos (`/projetos`), Pessoas
(`/parlamentares`), Partidos (`/partidos`) e Temas (`/temas`). Em tela estreita o menu MUST ficar fixo embaixo
da tela, com ícone e rótulo curto; em tela larga MUST aparecer na coluna da esquerda, junto com Sobre. O
conteúdo MUST NOT ficar escondido atrás do menu fixo.

#### Scenario: Celular
- **WHEN** o visitante abre a home num celular
- **THEN** vê o menu fixo embaixo com Início, Busca, Projetos, Pessoas, Partidos e Temas
- **AND** o último cartão da página pode ser rolado até ficar acima do menu

#### Scenario: Computador
- **WHEN** o visitante abre a home numa tela larga
- **THEN** os itens aparecem na coluna da esquerda, com Projetos entre Busca e Pessoas, e não há barra fixa embaixo

#### Scenario: Item ativo em Projetos
- **WHEN** o visitante abre a página de um projeto
- **THEN** o item Projetos aparece como ativo no menu
