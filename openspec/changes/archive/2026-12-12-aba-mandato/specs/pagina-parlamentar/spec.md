# Spec Delta

## MODIFIED Requirements

### Requirement: Aba Votos no perfil
A página do parlamentar SHALL ter as abas "Mandato" e "Votos", nessa ordem, como primeiras abas, fixas e
visualmente separadas das abas de tema, que continuam rolando de lado. O perfil MUST abrir em "Todas" (as
citações); "Mandato" fica em `?aba=mandato` e "Votos" em `?aba=votos`. A aba Votos lista os votos do parlamentar
nas votações principais de projetos acompanhados, da mais recente para a mais antiga, paginada em 20.

#### Scenario: Abertura do perfil
- **WHEN** o visitante abre o perfil da deputada fictícia Maria Exemplo
- **THEN** a aba "Todas" está selecionada, com as citações, e "Mandato" e "Votos" aparecem como primeiras abas, separadas dos temas

#### Scenario: Muitos temas
- **GIVEN** um parlamentar com citações em 12 temas
- **WHEN** o visitante rola as abas de tema para a direita
- **THEN** as abas "Mandato" e "Votos" continuam visíveis à esquerda
