# Proposal

## Why

Hoje a única forma de espalhar uma citação é copiar o endereço da barra do navegador. As redes que
mais importam para o público do Tribuna (WhatsApp, Telegram, X, Bluesky, Facebook) têm limites e
formatos diferentes, e o Instagram não aceita link: sem um botão que monte o texto certo para cada
uma e uma imagem para baixar, a citação circula mal ou não circula.

## What Changes

- Botão "Compartilhar" em cada citação (feed, página da citação e páginas de parlamentar/tema).
  - No celular, abre o compartilhamento nativo do sistema.
  - No computador, abre um menu com WhatsApp, Telegram, X, Bluesky, Facebook, Copiar link e
    Baixar imagem.
- Texto pronto por rede, respeitando o limite de cada uma, sem nunca cortar o trecho: ele vai
  inteiro ou não vai (o card mostra a fala completa).
- O link compartilhado leva uma marca curta da rede de origem (`?de=wa`, `?de=x`…), para que as
  aberturas possam ser atribuídas à rede (usada pela change `estatisticas-admin`). O endereço
  canônico continua sem a marca.
- Imagem quadrada 1080×1080 da citação para baixar (Instagram, stories, status).
- Card de compartilhamento com a cor da Casa e o endereço da citação impresso, para a imagem
  continuar levando à fonte mesmo circulando solta.
- Imagens de compartilhamento passam a ser guardadas em cache.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `compartilhamento`: ganha o botão de compartilhar, os formatos por rede, a marca de origem no
  link e a imagem quadrada; a imagem da citação ganha a cor da Casa, o endereço impresso e cache.

## Impact

- Novo componente cliente `app/componentes/Compartilhar.tsx`, usado em `app/Card.tsx`.
- Montagem dos textos e links por rede em `lib/compartilhar.ts` (funções puras, com testes).
- Nova rota da imagem quadrada em `app/citacao/[id]/`; ajustes em `app/citacao/[id]/opengraph-image.tsx`
  e `lib/og.tsx`.
- Nenhuma biblioteca nova, nenhum script de rede social na página.
