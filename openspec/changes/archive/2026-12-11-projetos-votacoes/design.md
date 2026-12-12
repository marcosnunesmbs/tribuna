# Design

## Context

Motivação e escopo em `proposal.md`; comportamento nas specs desta change. O protótipo com dados reais (PEC
26/2026, Câmara e Senado) e as decisões aceitas estão no artefato de proposta de 11/12/2026.

O que já existe e molda a solução:

- Robô de falas: `scripts/execucao.mjs` (trava `GET_LOCK('tribuna_execucao')`), agendador em `lib/robo.ts`
  (`setInterval` de 1 min dentro do processo do Next, desligável com `AGENDADOR=desligado`). Módulos de
  `scripts/` recebem a conexão pronta e não importam `conexao.mjs`.
- Dados só por `lib/dados.ts`; feed carregado inteiro por `carregar()` (`cache` do React) e fatiado por
  `?mostrar=N`; esquema em `db/esquema.sql` + `ALTERACOES` em `scripts/banco.mjs`; reset por `TABELAS_RESET`.
- Moldura de 600 px, `Card`, `Compartilhar`, `lib/og.tsx`, `ContarAbertura`, `RolagemLateral`, esqueletos.

O que as APIs entregam, conferido em 11/12/2026:

| | Câmara (`/api/v2`) | Senado (`/dadosabertos`) |
|---|---|---|
| Lista | `/votacoes?idOrgao=180&dataInicio&dataFim` (inclui simbólicas) | `/votacao?dataInicio&dataFim` (só nominais, votos dentro) |
| Detalhe | `/votacoes/{id}`: `proposicoesAfetadas`, `descricao`, `aprovacao`, `idEvento` | já na lista: `identificacao`, `codigoMateria`, `idProcesso`, `descricaoVotacao` |
| Votos | `/votacoes/{id}/votos` (vazio se simbólica) | `votos[]` com `siglaVotoParlamentar` |
| Orientação | `/votacoes/{id}/orientacoes` (bloco com nome truncado; composição em `/blocos`) | não há |
| Projeto | `/proposicoes?siglaTipo&numero&ano`, `/proposicoes/{id}` | `/processo?sigla&numero&ano` (tem `apelido`) |
| Pauta | `/eventos?idOrgao=180&dataInicio` + `/eventos/{id}/pauta` | `/plenario/agenda/dia/AAAAMMDD` |
| Em exercício | `/deputados` (513) | já nos votos (81) |

## Goals / Non-Goals

**Goals:**

- Coleta robusta e idempotente, separada do robô de falas, sem custo de IA.
- Regras de interpretação (resolver projeto, classificar votação, normalizar voto, título do resultado,
  quórum) puras e testadas, como `scripts/avulsa.mjs`.
- Páginas rápidas: o explorador recebe tudo do servidor numa resposta e filtra no navegador.

**Non-Goals:**

- Comissões, sessões do Congresso (vetos), medidas provisórias em comissão mista.
- Placar ao vivo, notificações, publicação automática em redes sociais.
- Resumo do projeto gerado por IA (o admin escreve ou cola e aprova).
- Card do voto individual para compartilhar (fica para depois).

## Decisions

### 1. Tabelas

```
projetos(id PK auto, sigla, numero, ano, UNIQUE(sigla,numero,ano), apelido, ementa, resumo,
         casa_origem, id_camara, id_senado, situacao_camara, situacao_senado, url_teor,
         acompanhar BOOL, na_pauta_em DATE, apresentado_em DATE, atualizado_em)
projeto_temas(projeto_id, tema_slug)
votacoes(id PK auto, casa, id_oficial, UNIQUE(casa,id_oficial), projeto_id, data_hora, descricao,
         tipo ENUM(principal,destaque,procedimento,redacao_final,a_classificar), tipo_pelo_admin BOOL,
         turno, nominal BOOL, secreta BOOL, aprovada BOOL NULL, sim, nao, abstencao, obstrucao,
         outros, ausentes, quorum, link_oficial, coletada_em)
votos(votacao_id, casa, parlamentar_id, PK(votacao_id, parlamentar_id), nome, partido, uf,
      voto_oficial, voto ENUM(sim,nao,abstencao,obstrucao,ausente,outro), INDEX(casa,parlamentar_id))
orientacoes(votacao_id, bancada, orientacao, partidos JSON)  -- partidos a que se aplica
resultados(id PK, votacao_id UNIQUE, status ENUM(pendente,publicada,descartada), titulo,
           criado_em, publicado_em)
coletas_votacoes(id, origem, inicio, fim, casa, novas, votos, erros, log)
```

Placar desnormalizado em `votacoes` para listas e cartões sem somar milhares de votos. `votos` guarda nome,
partido e UF da votação (como `falas.partido`), sem depender de `parlamentares`, porque a maioria dos
votantes não é acompanhada. `projetos` fica fora do `TABELAS_RESET` (cadastro do admin: apelido, resumo,
acompanhar); `votacoes`, `votos`, `orientacoes`, `resultados` e `coletas_votacoes` entram. O reset também
pega a trava das votações.

Alternativa descartada: guardar o JSON bruto da votação e calcular tudo na leitura. Fica simples de gravar,
mas a aba Votos do perfil (consulta por parlamentar em todas as votações) e o sitemap ficariam caros.

### 2. Módulos

- `scripts/votacoes.mjs` (puro, `votacoes.test.mjs`): `normalizarVoto`, `classificar(descricao, casa)`,
  `projetoCitado(descricao)` (regex de "Projeto de Lei nº X, de AAAA", "Proposta de Emenda à Constituição nº",
  "Projeto de Lei Complementar nº", ...), `quorum(sigla, casa)`, `turno(descricao)`, `tituloResultado`,
  `slugProjeto`, `partidosDaOrientacao(bancada, blocos)`, `placar(votos)`.
- `scripts/votacoes-camara.mjs` e `scripts/votacoes-senado.mjs`: busca e conversão para um formato comum
  `{ casa, idOficial, dataHora, descricao, aprovada, projeto: {sigla,numero,ano,idCasa}, votos[], orientacoes[] }`.
- `scripts/coleta-votacoes.mjs`: recebe a conexão, roda as duas Casas (uma falha não para a outra), resolve
  o projeto, grava em transação por votação, cria o resultado pendente quando cabe, registra em
  `coletas_votacoes`. Trava `GET_LOCK('tribuna_votacoes', 0)`: nunca espera a do robô de falas.
- `lib/votacoes.ts`: disparo manual e o trecho do agendador; `lib/dados.ts` ganha as leituras.
- Terminal: `npm run votacoes -- --de=AAAA-MM-DD --ate=AAAA-MM-DD [--casa=camara]`.

### 3. Resolver o projeto

Ordem: (1) projeto citado na descrição oficial, se houver; (2) Senado: `sigla/numero/ano` da própria votação;
(3) Câmara: `proposicoesAfetadas[0]`, ou o prefixo do id da votação (`2119881-412` → proposição 2119881).
Quando (1) difere de (3), a votação vai para o projeto citado e o projeto do prefixo não é criado só por isso.
Os ids de cada Casa ficam em `id_camara`/`id_senado` para os links oficiais e a rotina de situação.

Só entram tipos de proposição de mérito: PL, PLP, PEC, PDL, MPV, PLN (lista configurável). Votação cujo
projeto é um REQ/RPD/DTQ fica ligada ao projeto relacionado quando a API informa; senão é ignorada.

### 4. Classificar a votação

Regras sobre a descrição, em ordem, com testes por frase real coletada. Destaque antes de principal
("Mantido o texto", "Suprimido", "DTQ"); procedimento por palavra-chave (urgência, retirada de pauta,
adiamento, encerramento da discussão, interstício, preferência, verificação); redação final; principal
("Aprovad[oa]s? (o|a|as) (Projeto|Proposta|Substitutivo|Emendas do Senado|Subemenda Substitutiva)",
Senado "Votação nominal d[ao] (Projeto|Proposta)... nos termos do parecer"). O resto fica "a classificar".
`tipo_pelo_admin` impede a coleta de sobrescrever.

Votos e orientações só são guardados para `principal`, `redacao_final` e `a_classificar`
(`TIPOS_COM_VOTOS` em `scripts/votacoes.mjs`); nas demais fica o placar. A decisão vale pelo tipo efetivo
(o do admin, se houver). Corrigir para um tipo com votos busca a votação de novo na Casa
(`recoletarVotacao`); corrigir para um sem votos apaga os dela.

### 4b. Temas do projeto pela IA

Etapa no fim das rotinas de votações e de pauta: até 20 projetos sem classificação (`classificado_em` nulo) são
mandados ao motor e modelo do robô (`configuracoes.robo`). Prompt com os temas ativos (slug, nome, descrição,
palavras-chave) e o projeto (sigla, número, ementa, apelido); resposta estruturada `{ temas, temaNovo, motivo }`.
Regras puras em `scripts/projetos-ia.mjs` (prompt, esquema, conferência: só slugs ativos, até 3; tema novo com
slug que já existe vira o tema existente). Sugestão em `projetos.ia_temas`, `ia_tema_novo`, `ia_motivo`,
`ia_motor`, `classificado_em`; custo em `uso_ia` com `projeto_id`. Erro numa chamada não para a rotina e o projeto
fica para a próxima. É exceção à regra "a IA não cria temas": aqui ela só sugere, e quem cria é o admin ao aprovar.

### 5. Ausentes da Câmara

Na gravação de cada votação nominal da Câmara: lista de `/deputados` (em exercício) guardada em memória por
1 h, como as listas do painel de parlamentares. Quem não votou entra como `ausente` com partido e UF da
lista. Limitação conhecida: a lista é a de hoje, não a do dia da votação; aceitável para a coleta de
minutos depois, e a coleta noturna corrige trocas raras. No Senado os ausentes já vêm nos votos.

### 6. Agendamento

No mesmo `setInterval` de `lib/robo.ts`, uma segunda checagem independente: se há sessão deliberativa "Em
andamento" hoje numa das Casas (eventos da Câmara; agenda do Senado), coleta a cada 10 min; às 23h (Brasília)
repassa 3 dias; às 7h lê a pauta; às 6h atualiza situações. Um único `GET_LOCK('tribuna_votacoes')` serializa
as três rotinas. Erro de rede vira linha em `coletas_votacoes`, nunca exceção no processo.

### 7. Páginas e dados para o navegador

- `/projetos`: servidor, consultas sobre `projetos` + última votação principal.
- `/projeto/[slug]`: servidor. Linha do tempo = votações principais e situações.
- `/projeto/[slug]/votacao/[id]`: o servidor manda votos compactos (`[nome, partido, uf, voto, código, id]`)
  e a tabela por partido; o explorador (`Explorador.tsx`, cliente) desenha o hemiciclo em SVG e filtra. 513
  linhas ≈ 25 KB, sem paginação no servidor. Visão escolhida e filtros no endereço (`?ver=partido&partido=PL&uf=SP`)
  para o link compartilhado abrir igual.
- Foto: `Avatar` com a URL oficial montada por Casa + id, como hoje; sem foto, iniciais.
- Link para perfil só quando o parlamentar existe em `parlamentares` (ativo ou com histórico).
- Esqueletos novos em `Esqueletos.tsx` para as três rotas.

### 8. Feed misto

`carregar()` passa a devolver publicações `{ tipo: 'citacao' | 'resultado', data }` ordenadas pela data
(da fala ou da votação). `?mostrar=N` conta publicações. `Card` continua para citações; `CardResultado.tsx`
novo. Stories, busca e páginas de tema/partido/UF continuam só com citações.

### 9. Imagens e compartilhar

`lib/og.tsx` ganha `imagemDoResultado` (1200×630 e 1080×1080) reaproveitando fontes e marca. O link
compartilhado é a página da votação; o `opengraph-image` dela usa a imagem do resultado quando publicado, e
uma imagem neutra da votação quando não. Textos por rede em `lib/compartilhar.mjs` (função nova, testada).

### 10. Cores

Tokens no `globals.css`: `--color-voto-sim` (#257de0 / #338ced), `--color-voto-nao` (#ec4647 / #eb6263),
`--color-voto-abs`, `--color-voto-outro`, `--color-voto-ausente`, nos dois temas. O par Sim/Não passou no
validador de daltonismo (ΔE 23 claro, 21 escuro). Classes escritas inteiras (sem `bg-${x}`).

### 11. Perfil

`?aba=votos` no perfil: a faixa de abas vira `Votos` fixa + `RolagemLateral` só com os temas. Consulta em
`votos` por `(casa, parlamentar_id)` juntando `votacoes` principais de projetos acompanhados.

## Risks / Trade-offs

- [A Câmara muda o texto das descrições e a classificação erra] → testes com frases reais, "a classificar"
  como saída segura, correção pelo admin que a coleta respeita.
- [Projeto citado na descrição com regex frágil] → só usado quando casa com sigla, número e ano completos;
  divergência com o prefixo do id aparece no admin como "Revisar".
- [Volume: ~500 mil votos/ano] → índices em `(votacao_id)` e `(casa, parlamentar_id)`; placar desnormalizado.
- [API lenta ou fora do ar durante a sessão] → timeout por chamada, uma Casa não derruba a outra, coleta
  noturna repassa 3 dias.
- [Ausentes com o partido de hoje] → aceito e documentado; votos gravados nunca são reescritos depois.
- [Feed misto muda `carregar()`, usado em vários lugares] → tipo discriminado e testes da paginação; as
  outras listas filtram só citações.
- [Endpoint antigo do Senado (`/plenario/agenda`) marcado para desativação] → isolado em uma função; trocar
  pelo substituto quando sair.

## Migration Plan

1. `npm run banco` cria as tabelas novas (idempotente). Nada muda nas existentes.
2. Coleta manual dos últimos 30 dias pelo terminal ou pelo painel; o admin marca os projetos a acompanhar.
3. Liga o agendamento das votações (configuração própria, desligada por padrão).
4. Páginas públicas, menu e feed misto entram juntos, depois de existir ao menos um projeto acompanhado.

Rollback: desligar o agendamento e esconder o item do menu; as tabelas novas não afetam as antigas.

## Open Questions

- Lista final de tipos de proposição além de PL, PLP e PEC (PDL e MPV entram por padrão; dá para ajustar
  na configuração sem mudar specs).
- Horários exatos das rotinas de pauta e situação (configuráveis).
