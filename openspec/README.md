# OpenSpec — Tribuna

Especificações comportamentais do sistema, organizadas por domínio.

## Estrutura

### specs/
Fonte da verdade: como o sistema se comporta hoje.

| Domínio | Descrição |
|---------|-----------|
| [feed-publico](specs/feed-publico/spec.md) | Feed, filtros, página da citação, cartão e privacidade do visitante |
| [compartilhamento](specs/compartilhamento/spec.md) | Botão de compartilhar, textos por rede, imagens de compartilhamento, marca e ícones |
| [coleta](specs/coleta/spec.md) | Falas e links das APIs da Câmara e do Senado, vídeo e minutagem |
| [selecao](specs/selecao/spec.md) | Escolha do trecho literal por IA ou palavras-chave |
| [robo](specs/robo/spec.md) | Execuções manuais, agendadas e pelo terminal, configuração e reanálise |
| [moderacao](specs/moderacao/spec.md) | Acesso ao painel e fila de aprovação |
| [temas](specs/temas/spec.md) | Temas e projetos de lei acompanhados |
| [parlamentares](specs/parlamentares/spec.md) | Deputados e senadores acompanhados |
| [pagina-parlamentar](specs/pagina-parlamentar/spec.md) | Página pública de cada parlamentar |
| [pagina-tema](specs/pagina-tema/spec.md) | Página pública de cada tema ou projeto de lei |
| [seo](specs/seo/spec.md) | Sitemap, robots, canônicos e dados estruturados |
| [pagina-partido-estado](specs/pagina-partido-estado/spec.md) | Páginas públicas de partido e de estado |
| [estatisticas](specs/estatisticas/spec.md) | Contagem anônima de aberturas, compartilhamentos e prévias; painel do admin |

### changes/
Modificações propostas. Cada change vive na própria pasta até ser incorporada às specs.

## Convenções

- Textos em português do Brasil; palavras-chave RFC 2119 em inglês e maiúsculas
  (MUST, SHALL, SHOULD, MAY)
- Cenários no formato GIVEN / WHEN / THEN
- Specs descrevem **comportamento**, não implementação
- Regras do produto (citação literal, aprovação humana, desativar em vez de apagar) estão
  espalhadas nos domínios; o `CLAUDE.md` da raiz é o resumo delas
