# Design

## Context

- O layout raiz (`app/layout.tsx`) é o mesmo para o site e para o painel: cabeçalho com marca, "Sobre"
  e `SeletorTema`; o `body` já reserva espaço embaixo com `max-md:has-[#nav-admin-movel]:pb-16`.
- `app/admin/NavAdmin.tsx` já resolve o padrão pedido: `menu-horizontal` no topo a partir de `md` e
  `dock dock-sm` fixa embaixo abaixo de `md`, com ícones SVG de traço e `aria-current`.
- `carregar()` (`lib/dados.ts`) traz todas as citações publicadas e os temas ativos; a home de hoje
  filtra e pagina em memória (`lib/filtros.ts`, `Paginacao`, `paginaPedida`). `Card` é componente de
  servidor (com partes de cliente dentro, como `Compartilhar`).
- Ninguém dentro do site linka para `/?filtro=`; só links compartilhados de fora usam esses endereços.

## Goals / Non-Goals

**Goals:**
- Um menu público com o mesmo comportamento do menu do painel, sem duplicar a lógica dele.
- "Carregar mais" sem perder a posição de rolagem e sem depender de JavaScript.
- Páginas novas sem consulta nova ao banco além do que `carregar()` e `carregarParlamentares()` já dão.

**Non-Goals:**
- Rolagem infinita automática (o visitante decide quando carregar).
- Busca instantânea enquanto digita: `/busca` continua um formulário GET.
- Contar aberturas das páginas `/busca`, `/parlamentares` e `/temas` nas estatísticas.

## Decisions

### Menu: componente público + peças comuns com o do painel
Novo `app/componentes/NavPublica.tsx` (cliente, `usePathname`). Ícone, item da barra e item da dock
saem de `NavAdmin` para um módulo comum (`app/componentes/menu.tsx`), usado pelos dois. No computador,
os quatro itens entram no cabeçalho, entre a marca e "Sobre"; no celular, ficam na dock com
`id="nav-publica-movel"` e o `body` ganha `max-md:has-[#nav-publica-movel]:pb-16`.
O componente devolve `null` quando o caminho começa com `/admin`.
Seção ativa por prefixo: `/` e `/citacao/` → Início; `/busca` → Busca; `/parlamentares` e
`/parlamentar/` → Pessoas; `/temas` e `/tema/` → Temas. Partido e UF não acendem nenhum item.
Alternativa descartada: o menu em cada página (repetição) ou um segundo layout com route group
(mexeria na estrutura de pastas de todas as rotas públicas só para esconder um menu).

### Carregar mais: link `?mostrar=N` com navegação do Next, sem rolar
O botão é um `<Link href="/?mostrar=N+5" scroll={false} replace>`. Com JavaScript, o Next refaz só o
conteúdo do servidor e mantém rolagem e estado dos componentes de cliente (a faixa de novidades e a
lista de vistas não reiniciam); sem JavaScript, é um link comum. Depois da navegação, um pequeno
componente de cliente move o foco para o primeiro cartão novo (âncora `#c-{N+1}`, vindo da URL).
`mostrar` é limitado a 5..total e arredondado para múltiplo de 5; inválido vira 5.
Alternativas: rota de API devolvendo JSON e cartões montados no navegador (exigiria transformar o
`Card` em componente de cliente) ou ação de servidor devolvendo JSX (mais código para o mesmo
efeito). O custo do link é reenviar os cartões já mostrados a cada clique; com 5 por vez e listas de
dezenas, é aceitável.

### Busca: a home de hoje, mudada de endereço
`app/busca/page.tsx` recebe o formulário, o cabeçalho do parlamentar filtrado, a lista e a
`Paginacao` que hoje estão em `app/page.tsx`, apontando para `/busca`. O campo de texto ganha foco
automático quando não há filtro (veio do menu para buscar). A home, no começo do render, redireciona
com `permanentRedirect` quando há qualquer campo de `CAMPOS` na URL (para `/busca` com os mesmos
parâmetros, inclusive `pagina`) ou só `pagina` (para `/?mostrar=pagina*20`).

### Lista de parlamentares e nuvem de temas a partir das citações publicadas
Contagem em memória a partir de `carregar()`: por `casa:parlamentarId` e por slug de tema. Os dados
do cartão (partido-UF atual, nome) vêm de `carregarParlamentares()`, como no perfil; só entra quem
tem contagem > 0. Filtros `casa` e `uf` por GET, validados contra a lista; UF oferecida só das que
aparecem. Funções puras de contagem e de faixa de tamanho em `lib/indices.mjs`, testadas.
Tamanho da nuvem: 4 classes fixas escritas por extenso (`text-sm`, `text-base`, `text-xl`,
`text-3xl`), escolhidas pela posição da contagem entre o mínimo e o máximo em escala logarítmica,
para um tema muito grande não achatar os demais.

### SEO
`app/sitemap.ts` acrescenta `/parlamentares` e `/temas` com a data mais recente das citações.
`generateMetadata` da home, da busca e da lista seguem a spec `seo` (canônico fixo e `robots`).

## Risks / Trade-offs

- [Dock cobrindo o leitor de stories] → o leitor é `<dialog>` modal (camada de cima, cobre a dock).
  Conferir em 360 px.
- [Menu de compartilhar (`<details>`) no último cartão abrir atrás da dock] → o `pb-16` do `body`
  garante rolagem suficiente; conferir.
- [Links externos antigos com `?pagina=` caem numa home com muitas citações] → limite de `mostrar`
  no total existente; a página pesa o mesmo que a soma das páginas antigas.
- [Reenvio dos cartões a cada "Carregar mais"] → aceitável no volume atual; se crescer, trocar por
  ação de servidor que devolve só os novos, sem mudar a spec.

## Migration Plan

Sem banco. Deploy comum. A change `stories-no-feed` deve ser arquivada antes desta, porque esta
modifica requisitos da capability `novidades` criada por ela. Rollback: reverter o commit. Os 308
ficam em cache nos navegadores de quem já os seguiu; num rollback, manter `/busca` redirecionando de
volta para `/?...` evita 404 para essas pessoas.
