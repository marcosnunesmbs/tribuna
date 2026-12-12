# Spec Delta

## ADDED Requirements

### Requirement: Aba Votos no perfil
A página do parlamentar SHALL ter a aba "Votos" como primeira aba, fixa e visualmente separada das abas de
tema, que continuam rolando de lado. O perfil MUST abrir em "Todas" (as citações); "Votos" fica em
`?aba=votos`. A aba lista os votos do parlamentar nas votações principais de projetos acompanhados, da mais
recente para a mais antiga, paginada em 20.

#### Scenario: Abertura do perfil
- **WHEN** o visitante abre o perfil da deputada fictícia Maria Exemplo
- **THEN** a aba "Todas" está selecionada, com as citações, e "Votos" aparece como primeira aba, separada dos temas

#### Scenario: Muitos temas
- **GIVEN** um parlamentar com citações em 12 temas
- **WHEN** o visitante rola as abas de tema para a direita
- **THEN** a aba "Votos" continua visível à esquerda

### Requirement: Conteúdo da aba Votos
Cada item da aba Votos SHALL mostrar o voto, a data, o projeto (sigla, número, ano e apelido), o turno, o
resultado da votação e a orientação do partido do parlamentar quando houver, com a marca "votou diferente do
partido" só quando houve orientação Sim ou Não e o voto foi outro. Ausências aparecem como "Ausente". Cada item
leva à página da votação.

#### Scenario: Voto contra a orientação
- **GIVEN** o partido do deputado fictício João Exemplo orientou Sim e ele votou Não
- **WHEN** o visitante abre a aba Votos
- **THEN** o item mostra "Não", a orientação Sim e "votou diferente do partido"

#### Scenario: Sem votos
- **GIVEN** um parlamentar sem voto em votação principal de projeto acompanhado
- **WHEN** o visitante abre a aba Votos
- **THEN** a página explica que ainda não há votos de projetos acompanhados
