# custo-ia Specification

## Purpose

Registrar o uso e o custo de cada chamada à IA feita pelo robô ou pelo teste do motor e mostrar ao
admin quanto já foi gasto, por período, por modelo, por execução e por citação publicada.

## Requirements

### Requirement: Registro de cada chamada
Cada chamada à IA paga (Gemini, OpenRouter) ou com uso informado pela CLI (Claude Code) SHALL gravar
uma linha com: motor, modelo, execução (ou marca de teste), fala, tokens de entrada, de entrada em
cache, de saída e de raciocínio, custo em US$ e a origem do custo. A segunda tentativa de uma fala
(trecho não literal) é uma chamada a mais e grava outra linha.

#### Scenario: Fala analisada pelo OpenRouter
- **WHEN** o robô analisa uma fala com o OpenRouter e a API devolve uso e custo
- **THEN** uma linha é gravada com os tokens e o custo devolvidos, origem "api", ligada à execução e à fala

#### Scenario: Segunda tentativa
- **WHEN** a primeira resposta não é literal e o robô pergunta de novo
- **THEN** a fala fica com duas linhas de uso na mesma execução

#### Scenario: Motor de palavras-chave
- **WHEN** a execução usa o motor de palavras-chave
- **THEN** nenhuma linha de uso é gravada

#### Scenario: Chamada que falhou
- **WHEN** a API responde com erro e não devolve uso
- **THEN** nenhuma linha de uso é gravada e o erro segue o tratamento atual

### Requirement: Custo do Gemini pelo catálogo do OpenRouter
Para o Gemini (AI Studio), que só devolve tokens, o custo SHALL ser calculado com o preço do mesmo
modelo no catálogo público do OpenRouter (`google/<modelo>`): entrada sem cache, entrada em cache,
saída e raciocínio, cada um pelo seu preço, usando a faixa de prompts longos quando o pedido passa
do limite dela. O preço usado SHALL ficar gravado na linha.

#### Scenario: Modelo no catálogo
- **WHEN** o Gemini analisa uma fala com um modelo presente no catálogo
- **THEN** a linha grava os tokens, o custo calculado, origem "tabela" e o preço por token usado

#### Scenario: Prompt longo
- **WHEN** a entrada passa do limite da faixa de preço maior do modelo
- **THEN** o custo usa os preços dessa faixa

#### Scenario: Catálogo muda depois
- **WHEN** o preço do modelo muda no catálogo após a execução
- **THEN** o custo das linhas já gravadas não muda

### Requirement: Modelo sem preço
Quando não houver preço para o modelo (fora do catálogo, catálogo inacessível ou motor sem custo
informado), a linha SHALL ser gravada com os tokens e marcada "sem preço", sem custo, e a análise
SHALL seguir normalmente, com um aviso no log da execução.

#### Scenario: Catálogo fora do ar
- **WHEN** a busca do catálogo falha no início de uma execução com Gemini
- **THEN** as falas são analisadas, as linhas ficam "sem preço" e o log registra o aviso uma vez

### Requirement: Preço informado pelo admin
O admin SHALL poder informar, por motor e modelo, o preço em US$ por milhão de tokens de entrada, de
entrada em cache e de saída. Ao salvar, as linhas "sem preço" desse modelo SHALL ganhar custo com
origem "manual", e as próximas chamadas sem preço da API ou do catálogo usam esse preço.

#### Scenario: Preço para modelo fora do catálogo
- **GIVEN** linhas "sem preço" do modelo `gemini-2.5-flash`
- **WHEN** o admin informa o preço desse modelo
- **THEN** essas linhas passam a ter custo e o total do painel inclui esse gasto

#### Scenario: Preço manual não sobrepõe a API
- **WHEN** o admin informa preço para um modelo do OpenRouter
- **THEN** linhas com custo devolvido pela API continuam com o custo da API

### Requirement: Teste do motor registrado
A chamada feita por "Testar motor" no painel SHALL gravar uso como as outras, marcada como teste e
sem execução, e o painel SHALL mostrar o custo do teste junto do resultado.

#### Scenario: Teste com OpenRouter
- **WHEN** o admin testa o OpenRouter
- **THEN** o resultado do teste mostra tokens e custo, e o gasto entra no acumulado como teste

### Requirement: Painel de custo
A página do robô SHALL mostrar, no período escolhido (7, 30 ou 90 dias, ou tudo), em US$: custo
total, número de chamadas, tokens, custo por dia, custo por modelo e custo por citação publicada
(custo das execuções do período dividido pelas citações delas que foram publicadas). Linhas sem
preço SHALL aparecer contadas à parte, com o convite a informar o preço.

#### Scenario: Acumulado do mês
- **WHEN** o admin abre a página do robô e escolhe 30 dias
- **THEN** vê o total gasto, o gasto de cada dia e de cada modelo nesse período

#### Scenario: Chamadas sem preço
- **GIVEN** chamadas sem preço no período
- **WHEN** o admin abre o painel
- **THEN** o total vem acompanhado de quantas chamadas estão sem preço e de qual modelo

#### Scenario: Nenhum gasto
- **WHEN** não há chamada registrada no período
- **THEN** o painel mostra US$ 0,00 e uma mensagem de que não houve uso de IA paga

### Requirement: Gravação de uso não derruba a análise
Uma falha ao gravar o uso ou ao calcular o custo SHALL gerar só aviso no log; a fala SHALL ser
analisada e gravada como se o registro de custo não existisse.

#### Scenario: Erro ao gravar uso
- **WHEN** a gravação da linha de uso falha
- **THEN** a citação da fala é gravada normalmente e o log registra o aviso
