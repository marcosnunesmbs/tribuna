# resultado-votacao Specification

## Purpose

Transformar o fim de uma votação importante numa publicação do Tribuna: um resultado revisado pelo admin, que
aparece no feed e pode ser compartilhado com imagem própria, mostrando o placar e o caminho para ver os votos.

## Requirements

### Requirement: Resultado entra na fila
Quando uma votação principal de projeto acompanhado é gravada com resultado, o sistema SHALL criar um
resultado pendente para ela, uma única vez. Votações de procedimento, de destaque e de projetos não
acompanhados MUST NOT gerar resultado.

#### Scenario: Votação principal concluída
- **GIVEN** o PL 40/2026 está acompanhado
- **WHEN** a coleta grava a votação principal dele no Plenário da Câmara
- **THEN** aparece um resultado pendente na fila do admin

#### Scenario: Coleta repetida
- **GIVEN** já existe um resultado para a votação `camara:2000-5`
- **WHEN** a coleta grava a mesma votação de novo
- **THEN** nenhum resultado novo é criado

### Requirement: Nada vai a público sem aprovação
Um resultado MUST aparecer no feed, na página do projeto como publicação e no sitemap só depois que o admin
o publicar. O admin SHALL poder publicar, editar o título, descartar e retirar do feed um resultado já
publicado.

#### Scenario: Pendente não aparece
- **GIVEN** um resultado pendente
- **WHEN** o visitante abre o feed
- **THEN** o resultado não aparece

### Requirement: Título do resultado
O título sugerido MUST ser montado a partir da descrição oficial e do apelido do projeto (por exemplo "Câmara
aprova a PEC do ajuste fiscal em 1º turno"), sem IA. O admin SHALL poder editar o título antes de publicar,
e MUST NOT poder alterar o placar nem o resultado.

#### Scenario: Título sugerido
- **GIVEN** a votação "Aprovado o Projeto de Lei nº 40, de 2026" na Câmara, projeto com o apelido "Lei Exemplo"
- **WHEN** o resultado é criado
- **THEN** o título sugerido é "Câmara aprova a Lei Exemplo"

### Requirement: Cartão do resultado no feed
O resultado publicado SHALL aparecer no feed como um cartão próprio, intercalado com as citações pela data e
hora da votação: Casa, data e hora, título, barra do placar com a linha do quórum, números escritos, como
votaram os três maiores partidos e o link "Ver quem votou" para o explorador. Resultados MUST NOT entrar nas
novidades (stories).

#### Scenario: Feed com citações e resultado
- **GIVEN** duas citações de ontem e um resultado publicado de uma votação de hoje
- **WHEN** o visitante abre o feed
- **THEN** o cartão do resultado aparece antes das duas citações

### Requirement: Imagem do resultado
Cada resultado publicado SHALL ter imagem de prévia 1200×630 e uma quadrada 1080×1080 para baixar, com a faixa
na cor da Casa, Casa, data e turno, sigla e número, apelido ou resumo (nunca a ementa cortada), resultado,
barra do placar com os números e a linha do quórum, e o endereço da página.

#### Scenario: Link no WhatsApp
- **WHEN** alguém cola o link do resultado no WhatsApp
- **THEN** a prévia mostra a imagem com o placar e o título do resultado

### Requirement: Compartilhar o resultado
O cartão do resultado SHALL usar o mesmo botão de compartilhar das citações, com a marca de origem no link
e textos por rede. No X, quando o texto não couber em 280 caracteres, MUST cair para a forma curta "{sigla}
{número}/{ano} {aprovada|rejeitada} na {Casa}: {sim} a {não} {link}".

#### Scenario: X com título longo
- **GIVEN** um resultado com título de 300 caracteres
- **WHEN** o visitante compartilha no X
- **THEN** o texto é a forma curta com o placar e o link
