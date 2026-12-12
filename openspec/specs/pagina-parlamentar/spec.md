# pagina-parlamentar Specification

## Purpose

Dar a cada parlamentar uma página pública, estável e indexável, que reúna todas as suas citações
publicadas com a fonte oficial.

## Requirements

### Requirement: Endereço da página do parlamentar
O sistema SHALL servir a página do parlamentar em `/parlamentar/{casa}/{id oficial}-{nome sem acentos}`.
A Casa e o id oficial identificam a página; o nome no caminho é só legível e MUST NOT decidir qual
parlamentar é mostrado.

#### Scenario: Endereço correto
- **WHEN** o visitante abre `/parlamentar/camara/204534-tabata-amaral`
- **THEN** a página da deputada de id oficial 204534 é exibida

#### Scenario: Nome desatualizado ou ausente no endereço
- **GIVEN** o parlamentar 204534 da Câmara se chama "Tabata Amaral"
- **WHEN** o visitante abre `/parlamentar/camara/204534` ou `/parlamentar/camara/204534-outro-nome`
- **THEN** o sistema redireciona permanentemente para `/parlamentar/camara/204534-tabata-amaral`

### Requirement: Conteúdo da página do parlamentar
A página MUST mostrar foto oficial (ou iniciais), nome, cargo (deputado federal ou senador),
partido-UF atuais (com links para as páginas do partido e do estado), quantidade de citações publicadas, os temas mais citados com a contagem de cada um e a
lista de citações publicadas, da mais recente para a mais antiga, paginada em 20.

#### Scenario: Página com citações
- **GIVEN** um senador com 12 citações publicadas, 5 sobre saúde e 4 sobre educação
- **WHEN** o visitante abre a página dele
- **THEN** aparecem "Senador(a)", "12 citações publicadas" e os temas Saúde (5) e Educação (4)
- **AND** as 12 citações aparecem como no feed

#### Scenario: Filtrar por tema na página
- **WHEN** o visitante escolhe o tema Saúde na página do parlamentar
- **THEN** só as citações dele sobre saúde aparecem, e o endereço guarda a escolha

### Requirement: Página sem citações
Parlamentar sem nenhuma citação publicada, ou inexistente, MUST responder "não encontrado" (404).
Parlamentar desativado com citações publicadas MUST continuar com página.

#### Scenario: Sem citações publicadas
- **GIVEN** um deputado acompanhado sem citação publicada
- **WHEN** alguém abre a página dele
- **THEN** o sistema responde 404

#### Scenario: Parlamentar desativado
- **GIVEN** um senador desativado com 3 citações publicadas
- **WHEN** alguém abre a página dele
- **THEN** a página aparece com as 3 citações

### Requirement: Metadados e imagem da página do parlamentar
A página MUST ter título "Nome (PARTIDO-UF): falas no Congresso", descrição com cargo, Casa e
quantidade de citações, endereço canônico e uma imagem de compartilhamento 1200×630 com foto,
nome, partido-UF, cargo e quantidade de citações.

#### Scenario: Link da página colado numa rede
- **WHEN** o link da página de um parlamentar é colado numa rede social
- **THEN** a prévia mostra o nome, o cargo e a imagem com a foto do parlamentar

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
