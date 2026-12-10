# Design

## Context

- O feed (`app/page.tsx`) é um componente de servidor: carrega todas as citações publicadas
  (`carregar()` em `lib/dados.ts`), filtra e pagina em 20. O tipo `Citacao` não traz a data de
  publicação; ela existe no banco (`citacoes.decidido_em`, gravada ao publicar).
- O que já roda no navegador: `Avatar` (foto oficial), `Compartilhar` (recebe os links prontos,
  montados no servidor por `linksDeCompartilhamento`), `ContarAbertura`/`enviarEvento` (abertura
  por `sendBeacon`, uma por aba via `sessionStorage`) e `SeletorTema` (único uso de `localStorage`).
- Volume atual: de 2 a 19 citações publicadas por dia, trechos de 137 a 402 caracteres. Numa janela de
  14 dias são dezenas de citações, não milhares.
- Estatísticas: a coluna `estatisticas_diarias.canal` é `VARCHAR(12)`; uma origem nova não pede
  migração, só entrar na lista `ORIGENS` de `lib/estatisticas.mjs`.

## Goals / Non-Goals

**Goals:**
- A faixa e o leitor são uma camada só do navegador; o HTML do feed, os filtros, a paginação e o SEO
  ficam iguais.
- As regras (o que é novidade, agrupamento, ordem, tempo, corte da lista de vistas) ficam em funções
  puras testadas, como `lib/compartilhar.mjs` e `lib/estatisticas.mjs`.
- Funcionar com toque, mouse e teclado, e respeitar movimento reduzido.

**Non-Goals:**
- Sincronizar vistas entre aparelhos ou guardar algo no servidor.
- Faixa nas páginas de parlamentar, tema, partido ou UF (só no feed, por enquanto).
- Vídeo, áudio ou imagem gerada dentro do story.

## Decisions

### 1. Dados da janela vêm prontos do servidor, a decisão "novo ou visto" é do navegador
O feed passa ao componente da faixa as citações publicadas nos últimos 14 dias (pela data de
publicação), já com os links de compartilhar montados, com no máximo 200 itens. O navegador cruza com
a lista de vistas e decide o que mostrar.
- Alternativa: endpoint `/api/novidades` consultado pelo navegador. Descartada: mais um pedido, e o
  servidor saberia quando alguém abre a faixa. Com dados no HTML, nada sai do navegador.
- `Citacao` ganha `publicadaEm` (`decidido_em`, horário de Brasília), lido em `carregar()`.

### 2. A faixa só aparece depois que o JavaScript roda
O servidor não sabe o que o navegador já viu; renderizar rodinhas no servidor e depois sumir com elas
pisca. A faixa nasce vazia (sem ocupar altura) e aparece ao montar. Sem JavaScript, não há faixa.
- Custo: um pequeno deslocamento do conteúdo ao aparecer. Aceito: a faixa fica acima da busca e entra
  logo no primeiro quadro após a hidratação; não empurra conteúdo que a pessoa já esteja lendo.

### 3. Lista de vistas: `localStorage` com chave `tribuna:vistos`
Objeto `{ id: instante_em_ms }`. Ao marcar, entra o id com o instante; acima de 500, saem os mais
antigos. Toda leitura e escrita em `try/catch`; sem armazenamento, a lista é vazia e a marcação vale só
na página aberta. Mudanças avisam os outros componentes da mesma página (evento próprio) e das outras
abas (evento `storage`), para a faixa atualizar sem recarregar.
- Funções puras em `lib/vistos.mjs`: ler/validar o JSON guardado, marcar com corte em 500, separar
  novidades e já vistas, agrupar por parlamentar e ordenar, tempo de cada story.

### 4. Marcar como visto: três pontos de entrada
- Leitor: a fala fica 2 s na tela, no mesmo relógio pausável da barra. Passar antes disso não conta:
  a fala continua como novidade (decisão confirmada; o mesmo limite da contagem de abertura).
- Feed: componente pequeno no `Card` com `IntersectionObserver` (limite 0,6) e temporizador de 2 s,
  cancelado se o cartão sai da tela. O `Card` continua de servidor; só esse observador é de navegador.
- Página da citação: marca ao abrir, junto com a contagem de abertura.

### 5. Leitor em `<dialog>` modal
`showModal()` dá camada acima de tudo, foco preso dentro, Esc e fundo inerte sem biblioteca. Ao abrir,
o leitor empurra um estado no histórico (`#stories`), para o botão voltar do Android fechar o leitor em
vez de sair do site; ao fechar pelos outros meios, volta esse estado. O foco retorna à rodinha.
- Alternativa: rota própria (`/stories/...`). Descartada: o leitor depende da lista local de vistas e
  uma URL própria seria indexável e compartilhável sem sentido; compartilhar usa a página da citação.

### 6. Progresso por um relógio só
Um relógio de 50 ms conta o tempo mostrado da fala, parado enquanto houver pausa. Ele enche a barra
(largura = tempo / duração), marca como vista e conta a abertura aos 2 s, e avança ao chegar à
duração (4 s + 1 s a cada 15 caracteres). Com movimento reduzido, não avança: a barra da fala atual
aparece cheia e o relógio só serve para o "visto" e a contagem da abertura.
- Alternativa: animação CSS na barra com `animationend`. Trocada pelo relógio porque o "visto" aos 2 s
  precisa do mesmo tempo pausável; dois mecanismos de tempo poderiam divergir.

### 7. Gestos com Pointer Events
Pressionar mais de 250 ms pausa e soltar retoma, sem navegar; toque curto navega (terço esquerdo volta,
resto avança); arrastar para baixo mais de 80 px fecha. Texto com `user-select: none` e sem menu de
toque longo no iOS dentro da área de toque; os links e botões ficam fora dessa área.

### 8. Trecho inteiro, letra que encolhe
Tamanho inicial por faixa de tamanho do trecho e, ao montar, reduz em passos até o texto caber na
área (sem rolagem); piso de 16 px. Nunca corta nem põe reticências.

### 9. Abertura nas estatísticas
O leitor conta a abertura (`citacao`, id, canal `stories`) quando a fala completa 2 s, pela mesma
função e chave de `sessionStorage` que `ContarAbertura` usa (`contarAberturaUmaVez`), para a mesma citação não contar duas
vezes na mesma aba (leitor e depois página). `stories` entra em `ORIGENS` e em `NOME_CANAL`; o painel
já lista as origens a partir dessa lista. A validação do servidor aceita a origem nova pela lista.

## Risks / Trade-offs

- [Deslocamento ao aparecer a faixa] → altura da faixa fixa e pequena; aparece antes de qualquer rolagem.
- [Muitos dados no HTML do feed] → janela de 14 dias e teto de 200 itens; só os campos que o leitor usa.
- [Texto que não cabe nem a 16 px numa tela muito baixa] → com trechos de até ~400 caracteres cabe em
  360×640; acima disso a área de texto rola em vez de cortar (a regra de nunca cortar prevalece).
- [Visto por rolagem rápida no feed] → só conta com 2 s parado (e 60% visível no feed).
- [Pressionar para pausar conflita com seleção de texto] → seleção desligada só dentro do leitor; a
  página da citação continua permitindo copiar o trecho.
- [Abertura por story infla as estatísticas] → conta só com 2 s na tela e uma vez por aba, com origem
  própria, separável no painel.

## Migration Plan

Sem migração de banco. Implantação normal; reverter é remover a faixa do feed (os vistos guardados
nos navegadores ficam sem uso e não atrapalham).
