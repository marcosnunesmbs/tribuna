# Design

## Context

- O `Card` (`app/Card.tsx`) é um componente de servidor usado no feed e na página da citação (e
  será usado nas páginas de parlamentar e tema da change `paginas-parlamentar-tema-seo`).
- O card 1200×630 já existe (`app/citacao/[id]/opengraph-image.tsx` + `lib/og.tsx`), com tamanho
  de letra por comprimento do trecho e foto embutida; pesa cerca de 130 KB (abaixo do limite de
  ~300 KB em que o WhatsApp deixa de mostrar a prévia).
- Hoje a rota de imagem responde `no-store` em dev; a página da citação é `force-dynamic`.
- O site promete não coletar dados do visitante e não carrega script de terceiros.

## Goals / Non-Goals

**Goals:**
- Um botão leve, sem dependências, que funcione com e sem JavaScript (links normais como base).
- Textos por rede gerados por funções puras e testadas.

**Non-Goals:**
- Contar os cliques (fica na change `estatisticas-admin`; aqui só deixamos o ponto de chamada).
- Imagem vertical 1080×1920 (o quadrado cobre feed, stories e status com menos trabalho).
- Encurtador de links próprio.

## Decisions

- **Componente cliente `Compartilhar` com menu em `<details>`.** Os itens são `<a href>` para as URLs
  de intenção de cada rede, então funcionam sem JS. Com JS: se `navigator.share` existir e o aparelho
  for de toque (`matchMedia('(pointer: coarse)')`), o clique no botão chama o compartilhamento nativo
  em vez de abrir o menu; "Copiar link" usa `navigator.clipboard.writeText` com retorno visual.
  Alternativa: biblioteca de botões sociais. Rejeitada por trazer scripts e peso.
- **URLs de intenção:** WhatsApp `https://wa.me/?text=`; Telegram `https://t.me/share/url?url=&text=`;
  X `https://x.com/intent/post?text=&url=`; Bluesky `https://bsky.app/intent/compose?text=`;
  Facebook `https://www.facebook.com/sharer/sharer.php?u=`. Abrem em nova aba (`target=_blank`,
  `rel=noopener`).
- **`lib/compartilhar.ts` (puro):** `linkCompartilhado(id, rede)` monta `${URL_SITE}/citacao/{id}?de=xx`;
  `textoCompartilhado(c, rede)` aplica os formatos e limites da spec. Contagem de caracteres por
  grafema (`Intl.Segmenter`), porque emoji e acentos combinados contam diferente. X: soma o texto +
  espaço + 23; Bluesky: texto + quebra + link inteiro; se passar, usa a forma curta. Testes em
  `scripts/` ou ao lado, rodando com `npm test`.
- **Ponto de chamada para estatísticas:** o componente chama `aoCompartilhar(rede)` no clique (sem
  `preventDefault`), que nesta change não faz nada; a change de estatísticas preenche.
- **Canônico:** a página da citação já declara `alternates.canonical: /citacao/{id}`, então `?de=` não
  cria duplicata; nenhuma mudança além de garantir que o parâmetro é ignorado.
- **Imagem quadrada:** rota `app/citacao/[id]/quadrado/route.tsx` que reaproveita o layout do card
  (extraído para uma função em `lib/og.tsx` que recebe largura e altura) e responde com
  `Content-Disposition: attachment; filename="tribuna-{slug-nome}-{AAAA-MM-DD}.png"`. "Baixar imagem"
  é um `<a href download>`.
- **Visual do card:** faixa e aspas na cor da Casa (verde `#0B6B3A` / azul `#0A3D7A`, as cores da
  marca); rodapé com `{domínio}/citacao/{id}` em letra pequena ao lado da `Marca`.
- **Cache:** as duas rotas de imagem respondem `Cache-Control: public, max-age=3600, s-maxage=86400`.
  A citação publicada não muda de texto; se for retirada, o 404 passa a valer quando o cache vencer.

## Risks / Trade-offs

- [Rede muda a URL de intenção] → URLs isoladas em `lib/compartilhar.ts`, um lugar para corrigir.
- [Bluesky conta o link inteiro e o trecho raramente cabe] → é o comportamento esperado: forma curta
  com o card mostrando o trecho.
- [Imagem retirada continua em cache por até 1 dia em proxies] → aceitável; as próprias redes guardam
  prévias por mais tempo que isso.
- [`navigator.share` em computador com tela de toque abre o nativo] → aceitável, é o comportamento do sistema.
- [Teste real da prévia exige endereço público] → validar no deploy ou com túnel temporário; em local,
  conferir as meta tags e os PNGs.

## Migration Plan

Sem migração. Links antigos (sem `?de=`) continuam válidos.
