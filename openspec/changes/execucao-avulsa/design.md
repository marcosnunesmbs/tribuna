# Design

## Context

Motivação em proposal.md; comportamento nas deltas de `robo`, `selecao` e `coleta`.

Hoje o fluxo é `abrirExecucao` (trava `GET_LOCK`, linha em `execucoes`) → `coletar(db, { dias })`
→ `selecionar(db, { motor, modelo, limite, paralelo })`. Pontos relevantes:

- `coletar` lê `parlamentares WHERE ativo` e calcula `inicio` e `fim` a partir de `dias`.
- `selecionar` lê `falas WHERE analisada_em IS NULL` e `carregarTemasAtivos`, e monta o prompt
  com todos os temas.
- A citação tem id derivado da fala (`idCitacao(codigo_oficial)`): uma fala, uma citação. A regra
  "nunca tocar em fala com citação" da execução avulsa evita qualquer conflito com isso.
- `execucoes.origem` é `ENUM('manual','agendada','terminal')`, e `dias` é `NOT NULL`.
- Preço: `carregarPrecos` e `escolherCusto` (`scripts/uso-ia.mjs`, `scripts/custo.mjs`).
- Disparo no site: `dispararExecucao` em `lib/robo.ts`, com conexão dedicada e execução em segundo
  plano.

## Goals / Non-Goals

**Goals:**
- Um só caminho de execução: a avulsa é a execução normal com um objeto `filtros`, não um segundo
  robô.
- Regras de filtro, elegibilidade e estimativa em funções puras e testadas.
- Prévia barata: no máximo duas consultas agregadas, sem ler as transcrições para a memória do
  Node.

**Non-Goals:**
- Várias citações por fala.
- Lembrar com quais temas cada fala já foi analisada, para evitar reanálise inútil.
- Agendar execuções avulsas.
- Execução avulsa com parlamentar desativado.

## Decisions

### 1. `filtros` atravessa execução, coleta e seleção

```
filtros = {
  parlamentares: [{ id, nome }],   // ids internos; nome só para o histórico
  temas:         [{ id, slug, nome }],
  de: 'AAAA-MM-DD', ate: 'AAAA-MM-DD',
}
```

- `abrirExecucao(db, { origem: 'avulsa', filtros, ... })` repassa os filtros.
- `coletar(db, { parlamentarIds, de, ate })`: sem `parlamentarIds`, todos os ativos. Sem `de/ate`,
  usa `dias`, como hoje.
- `selecionar(db, { filtros })`: sem filtros, comportamento atual.

A execução normal passa `filtros = null` e nada muda para ela.

*Alternativa descartada:* uma função `executarAvulsa` separada. Duplicaria trava, placar, log e
registro, que é justamente o que tem de ser igual.

### 2. Novo módulo puro `scripts/avulsa.mjs`

- `validarFiltros(entrada, { parlamentaresAtivos, temasAtivos, hoje })`: confere que há pelo menos
  um filtro, que as datas são válidas, que `de <= ate`, que o período tem no máximo 365 dias e que
  parlamentares e temas existem e estão ativos. Devolve `{ ok, filtros }` ou
  `{ ok: false, erro }`, com mensagem em pt-BR. Usada pelo painel, pela ação do servidor e pelo
  terminal.
- `condicaoElegiveis(filtros)`: devolve `{ sql, params }` com o `WHERE` das falas elegíveis.
  - transcrição não vazia;
  - `f.data` entre `de 00:00` e `ate 23:59:59`;
  - `f.parlamentar_id IN (…)` quando houver parlamentar;
  - `NOT EXISTS (SELECT 1 FROM citacoes c WHERE c.fala_id = f.id)`;
  - sem filtro de tema: `f.analisada_em IS NULL`. Com tema, sem essa condição.
- `estimarCusto({ falas, caracteres, caracteresFixos, preco })`: calcula os tokens de entrada como
  ⌈(caracteres das transcrições + falas × parte fixa do prompt) / 4⌉ e soma uma saída fixa de
  ~300 tokens por fala, com o preço de `escolherCusto`. Devolve `null` sem preço.

*Por que a regra B em SQL e não em JS:* o limite (até 500) e a ordem (mais recentes) têm de valer
sobre as falas elegíveis. Filtrar depois do `LIMIT` daria menos falas que o pedido.

### 3. Prévia por agregação

`previaAvulsa(db, { filtros, motor, modelo, limite })` em `scripts/execucao.mjs`:

```sql
SELECT COUNT(*) AS total FROM falas f WHERE <elegíveis>;
SELECT COUNT(*) AS n, SUM(LEAST(CHAR_LENGTH(transcricao), 60000)) AS caracteres
  FROM (SELECT f.transcricao FROM falas f WHERE <elegíveis>
         ORDER BY f.data DESC LIMIT ?) x;
```

- A parte fixa do prompt é o tamanho de `montarPrompt({ transcricao: '' , ... }, temasDoPrompt)`,
  calculado uma vez.
- O preço vem de `carregarPrecos`, com o mesmo critério da execução real.
- Não pega a trava: é só leitura.

Retorno: `{ total, analisadas: n, custo, semPreco }`.

*Alternativa descartada:* montar o prompt de cada fala. Seria preciso, mas lê até 30 MB de
transcrições por clique.

### 4. Temas do prompt

`selecionar` usa `temasDoPrompt = filtros?.temas?.length ? ativos ∩ filtro : ativos`. Os slugs
aceitos na conferência (`conferirResposta`) são os mesmos `temasDoPrompt`, então tema fora do
filtro é recusado, como pede a delta de `selecao`.

### 5. Banco

Entrada nova em `ALTERACOES` (`scripts/banco.mjs`) e no `db/esquema.sql`:

```sql
ALTER TABLE execucoes
  MODIFY origem ENUM('manual','agendada','terminal','avulsa') NOT NULL,
  ADD COLUMN filtros JSON NULL AFTER dias;
```

- `dias` recebe o tamanho do período (`ate - de + 1`), para o histórico continuar coerente.
- `filtros` guarda o objeto da decisão 1, com nomes, para o histórico não depender de cadastro
  renomeado.

### 6. Painel

- Seção "Execução avulsa" em `/admin/robo`, num componente de cliente com estes campos:
  - parlamentares (lista de ativos com busca por nome e caixas de seleção);
  - temas (caixas de seleção);
  - de/até, com padrão nos últimos 30 dias;
  - motor e modelo (padrão: o configurado);
  - limite e paralelo.
- Ação `calcularPrevia(form)`: valida e devolve a prévia, mais uma *assinatura* (os filtros
  normalizados em JSON). O cliente guarda a assinatura e libera "Executar" só enquanto a
  assinatura do formulário atual for igual. Qualquer mudança bloqueia de novo.
  A prévia é chamada direto (`startTransition`), fora do envio do formulário. No React 19, uma ação
  de formulário reseta os campos quando termina, e o "Executar" mandaria os filtros vazios.
- Ação `executarAvulsa(form)`: valida de novo no servidor e chama `dispararAvulsa` (`lib/robo.ts`,
  mesmo padrão de `dispararExecucao`). Volta com toast `avulsa-iniciada`, `execucao-ocupada` ou
  com o erro da validação.
- Histórico: na coluna de origem, "avulsa". Embaixo, um resumo dos filtros, como "2 parlamentares
  · tema PL X · 01/02–31/03".

*Por que a assinatura no cliente e não um token no servidor:* a prévia é uma proteção contra gasto
por engano, não uma regra de segurança. O servidor valida os filtros de qualquer forma, e o
limite continua valendo.

### 7. Terminal

`npm run importar -- --parlamentar=camara:204534,senado:5672 --tema=pl-0000-2026 --de=2026-01-01 --ate=2026-06-30 [--previa]`

- Parlamentar no formato `casa:id_oficial`, o identificador visível nas URLs do site. Tema pelo
  slug.
- Com qualquer filtro, a execução vira avulsa. `--previa` imprime a prévia e sai sem abrir
  execução.

### 8. Rastreio

`selecionar` já recebe `origem`; com `avulsa`, a tag sai sozinha. Os metadados ganham
`filtroParlamentares`, `filtroTemas` e `periodo` (strings), porque o Langfuse aceita metadados só
como texto.

## Risks / Trade-offs

- [Coleta de 365 dias de vários parlamentares é lenta e segura a trava por muito tempo] → A
  agendada só espera. O log mostra o andamento por parlamentar. Não há botão de parar no painel
  hoje (fora do escopo), então a prévia e o limite são os freios. Conferir na implementação se a
  API da Câmara pagina discursos em períodos longos.
- [A estimativa ignora a segunda tentativa e as falas que a coleta vai trazer] → O aviso aparece
  na prévia, e o limite continua sendo o teto real de falas.
- [Reanalisar "analisada sem citação" com um tema que já existia gasta IA à toa] → Aceito: é uma
  ação explícita do admin, com a prévia mostrando o custo. Guardar os temas de cada análise fica
  para depois (Non-Goal).
- [Fala analisada sem citação ganha citação nova numa rodada avulsa, e o `analise_motor` antigo é
  sobrescrito] → Aceito: o registro passa a refletir a última análise, como na reanálise atual.

## Migration Plan

1. `npm run banco` aplica a alteração em `execucoes`. É idempotente, e linhas antigas ficam com
   `filtros = NULL`.
2. Deploy do código. Execuções normais não mudam.
3. Rollback: voltar o código basta. A coluna e o valor novo do ENUM não atrapalham a versão
   anterior, desde que não haja linhas `avulsa`. Se houver, deixar a coluna e o ENUM como estão.
