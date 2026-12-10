# Proposal

## Why

Hoje o site público tem uma página só para tudo: a home junta novidades, busca com filtros e lista
paginada, e não há como ver de uma vez quem é acompanhado ou quais temas existem sem abrir `/sobre`.
O menu fixo embaixo da tela do painel admin funcionou bem no celular; o mesmo padrão dá ao visitante
quatro caminhos claros: ler, buscar, escolher um parlamentar, escolher um tema.

## What Changes

- Menu público fixo: no celular, barra embaixo da tela (Início, Busca, Pessoas, Temas); no computador,
  os mesmos itens no topo. Some nas páginas do painel (`/admin`), que já têm o próprio menu.
  "Sobre" continua no cabeçalho.
- **BREAKING** Home (`/`) vira só leitura: novidades (stories) e as citações publicadas, 5 de início e
  um botão "Carregar mais" que acrescenta mais 5. Sai da home a busca, os filtros e a paginação por
  página (`?pagina=`).
- Nova página `/busca`: o formulário de busca e filtros de hoje e os resultados na própria página,
  paginados de 20 em 20. Endereços antigos da home com filtro (`/?q=...`, `/?tema=...`) redirecionam
  para `/busca` com os mesmos filtros; `/?pagina=N` vai para a home com as mesmas citações carregadas.
- Nova página `/parlamentares`: cartões dos parlamentares com citação publicada (foto, nome,
  partido-UF, Casa, número de citações), cada um levando ao perfil; filtro por Casa e UF.
- Nova página `/temas`: nuvem dos temas com citação publicada, tamanho pela quantidade de citações e o
  número ao lado, cada um levando à página do tema.
- Sitemap passa a incluir `/parlamentares` e `/temas`; regras de canônico e `noindex` passam da home
  com filtro para `/busca` e para a home com mais citações carregadas.

## Capabilities

### New Capabilities
- `navegacao`: menu público fixo e as páginas de índice que ele abre (`/parlamentares` e `/temas`).

### Modified Capabilities
- `feed-publico`: home sem filtros e com "Carregar mais" de 5 em 5; busca e filtros movidos para
  `/busca` (paginação de 20 só lá); redirecionamento dos endereços antigos.
- `seo`: sitemap com `/parlamentares` e `/temas`; canônico e `noindex` da home com `?mostrar` e de
  `/busca` e das listas com filtro.
- `novidades`: a faixa de novidades fica no topo da home (não há mais busca abaixo dela) e o feed sem
  JavaScript continua funcionando com o link "Carregar mais". Esta capability nasce com a change
  `stories-no-feed`, que MUST ser arquivada antes desta.

## Impact

- `app/layout.tsx` (cabeçalho, menu, espaço embaixo para a barra), novo componente de menu público em
  `app/componentes/`, ícones compartilhados com `app/admin/NavAdmin.tsx`.
- `app/page.tsx` (home), nova `app/busca/page.tsx`, `app/parlamentares/page.tsx`, `app/temas/page.tsx`.
- `lib/filtros.ts` (reaproveitado pela busca), `app/sitemap.ts`, `CLAUDE.md`.
- Sem mudança no banco, nas APIs nem no painel. Estatísticas: as páginas novas não são contadas (só
  citação, parlamentar, tema, partido e UF, como hoje).
