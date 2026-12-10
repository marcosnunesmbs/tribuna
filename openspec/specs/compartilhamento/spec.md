# Compartilhamento Specification

## Purpose
Fazer cada citação e o site aparecerem corretamente quando o link é compartilhado em redes sociais
e mensageiros, com imagem própria, título e descrição, e oferecer a marca em arquivos de imagem.

## Scope
Incluído:
- Metadados Open Graph e Twitter do site e de cada citação
- Imagem de compartilhamento gerada para o site e para cada citação
- Ícones do site (favicon e ícone Apple)
- Arquivos da marca para perfis
- Regras para buscadores

Fora do escopo:
- Publicação automática em redes sociais (planejada, ainda não existe)

## Requirements

### Requirement: Metadados de cada citação
A página de uma citação publicada MUST ter título "Nome (PARTIDO-UF)", descrição com o trecho
entre aspas, a Casa e a data, endereço canônico absoluto e tipo de conteúdo "artigo" com a data
de publicação no fuso de Brasília.

#### Scenario: Link compartilhado
- GIVEN uma citação publicada
- WHEN o link `/citacao/{id}` é colado numa rede social
- THEN a prévia mostra o nome do parlamentar, o trecho e a imagem da citação

#### Scenario: Endereço absoluto
- GIVEN o endereço público do site está configurado
- WHEN os metadados são gerados
- THEN todos os links e imagens usam esse endereço absoluto

### Requirement: Imagem da citação
O sistema MUST gerar uma imagem 1200×630 para cada citação publicada com o trecho completo, foto
ou iniciais, nome, partido-UF, Casa, data, a marca, a cor da Casa (verde Câmara, azul Senado) e o
endereço da citação impresso. O trecho MUST NOT ser cortado: o tamanho da letra diminui conforme o
comprimento. A imagem SHALL ser servida com cache de pelo menos 1 hora.

#### Scenario: Trecho longo
- GIVEN uma citação com o trecho no tamanho máximo permitido
- WHEN a imagem é gerada
- THEN o trecho aparece inteiro, em letra menor

#### Scenario: Citação não publicada
- GIVEN uma citação pendente
- WHEN alguém pede a imagem dela
- THEN o sistema responde "não encontrado"

#### Scenario: Foto indisponível
- GIVEN a foto oficial não responde a tempo
- WHEN a imagem é gerada
- THEN as iniciais do parlamentar aparecem no lugar da foto

#### Scenario: Cor da Casa
- **GIVEN** uma citação do Senado
- **WHEN** a imagem é gerada
- **THEN** a faixa de destaque é azul Senado e o endereço `/citacao/{id}` aparece na imagem

#### Scenario: Pedido repetido
- **WHEN** a imagem de uma citação é pedida duas vezes na mesma hora
- **THEN** a resposta traz cabeçalho de cache que permite reaproveitá-la

### Requirement: Marca e ícones
O sistema SHALL servir favicon, ícone Apple, imagem de compartilhamento do site e arquivos da
marca para perfis (avatar e logo, claro e escuro), com o mesmo desenho do símbolo.

#### Scenario: Favicon pequeno
- GIVEN o navegador mostra o ícone em 16 px
- WHEN a aba é exibida
- THEN aparece a versão compacta do símbolo, legível nesse tamanho

### Requirement: Buscadores
O sistema MUST pedir aos buscadores que não indexem o painel administrativo.

#### Scenario: robots
- WHEN um buscador lê as regras do site
- THEN `/admin` aparece como não permitido

### Requirement: Botão de compartilhar
Toda citação exibida (feed, página da citação, páginas de parlamentar e de tema) SHALL ter um botão
"Compartilhar". Onde o aparelho oferecer compartilhamento nativo, o botão MUST abri-lo; senão MUST
abrir um menu com WhatsApp, Telegram, X, Bluesky, Facebook, Copiar link e Baixar imagem.

#### Scenario: Celular
- **GIVEN** um navegador com compartilhamento nativo
- **WHEN** o visitante toca em "Compartilhar"
- **THEN** abre a janela de compartilhamento do sistema com o texto e o link da citação

#### Scenario: Computador
- **GIVEN** um navegador sem compartilhamento nativo
- **WHEN** o visitante clica em "Compartilhar"
- **THEN** aparece o menu com as sete opções

#### Scenario: Copiar link
- **WHEN** o visitante escolhe "Copiar link"
- **THEN** o link da citação vai para a área de transferência e o botão confirma "Link copiado"

### Requirement: Sem scripts de terceiros
O compartilhamento MUST usar só links montados pelo próprio site e MUST NOT carregar scripts, pixels
ou widgets das redes sociais.

#### Scenario: Página com o botão
- **WHEN** uma página com citações é carregada
- **THEN** nenhum recurso de domínio de rede social é pedido pelo navegador

### Requirement: Texto por rede
O texto enviado a cada rede MUST seguir o formato e o limite dela. O trecho MUST ir inteiro e literal
ou não ir; MUST NOT ser cortado, resumido nem terminar em reticências.
- WhatsApp, Telegram e compartilhamento nativo: `“trecho” — Nome (PARTIDO-UF), Casa, data` e o link.
- X (280 caracteres, link conta 23) e Bluesky (300 caracteres, link conta inteiro): o mesmo texto se
  couber; senão `Nome (PARTIDO-UF) na Casa, data:` e o link.
- Facebook: só o link.

#### Scenario: Trecho curto no X
- **GIVEN** um trecho de 140 caracteres
- **WHEN** o visitante escolhe X
- **THEN** a janela do X abre com o trecho completo entre aspas, o autor e o link

#### Scenario: Trecho longo no X
- **GIVEN** um trecho de 402 caracteres
- **WHEN** o visitante escolhe X
- **THEN** a janela do X abre só com "Nome (PARTIDO-UF) na Câmara, 08/12/2026:" e o link

#### Scenario: WhatsApp
- **WHEN** o visitante escolhe WhatsApp
- **THEN** abre o WhatsApp com o trecho completo, o autor, a Casa, a data e o link

### Requirement: Marca de origem no link
Cada link compartilhado MUST levar a marca da rede escolhida no parâmetro `de` (`wa`, `tg`, `x`,
`bs`, `fb`, `nt` para nativo, `cp` para copiado). A página aberta por esse link MUST ser idêntica à
sem marca e declarar o endereço sem a marca como canônico.

#### Scenario: Link do Telegram
- **WHEN** o visitante compartilha no Telegram a citação `c1`
- **THEN** o link enviado é `{site}/citacao/c1?de=tg`

#### Scenario: Marca desconhecida
- **WHEN** alguém abre `/citacao/c1?de=qualquer`
- **THEN** a página abre normalmente

### Requirement: Imagem quadrada para baixar
O sistema SHALL oferecer, para cada citação publicada, uma imagem 1080×1080 com o mesmo conteúdo do
card (trecho inteiro, foto, nome, partido-UF, Casa, data, marca e endereço da citação), baixada com
nome de arquivo legível. Citação não publicada MUST responder 404.

#### Scenario: Baixar imagem
- **WHEN** o visitante escolhe "Baixar imagem"
- **THEN** o navegador baixa `tribuna-{nome}-{data}.png` em 1080×1080 com o trecho completo
