# Moderação Specification

## Purpose
Garantir que nenhuma citação vá a público sem aprovação de um admin, oferecendo uma fila para
revisar, publicar, descartar, retirar do feed e excluir citações.

## Scope
Incluído:
- Acesso ao painel por senha única
- Fila por status (pendentes, publicadas, descartadas) com contagens
- Ações individuais e em massa
- Contador de pendentes na navegação do painel
- Avisos de resultado de cada ação

Fora do escopo:
- Cadastro de temas e parlamentares (ver `temas` e `parlamentares`)

## Requirements

### Requirement: Acesso restrito
Toda página e toda ação do painel MUST exigir sessão de admin. O login MUST usar a senha definida
no ambiente do servidor; a sessão dura 7 dias e trocar a senha MUST invalidar todas as sessões.

#### Scenario: Sem sessão
- GIVEN um visitante sem sessão
- WHEN abre qualquer página de `/admin`
- THEN é levado ao login

#### Scenario: Senha errada
- WHEN alguém envia uma senha errada
- THEN o login é recusado com atraso de cerca de 1 segundo

#### Scenario: Senha não configurada
- GIVEN o ambiente não define a senha
- WHEN alguém tenta entrar
- THEN nenhum login é aceito

### Requirement: Fila de revisão
A fila MUST mostrar cada citação com o trecho destacado dentro do parágrafo de origem, parlamentar,
data, minutagem, temas, links oficiais e, quando houver, o motor e o motivo da escolha. A fila
SHALL paginar em 30 itens e mostrar a contagem de cada status.

#### Scenario: Trecho fora do contexto
- GIVEN o trecho não aparece literalmente no parágrafo
- WHEN a citação é exibida
- THEN a fila mostra um alerta para descartar

#### Scenario: Parágrafo longo
- GIVEN um parágrafo muito maior que o trecho
- WHEN a citação é exibida
- THEN aparece só o entorno do trecho, com o parágrafo inteiro recolhido

### Requirement: Decisão individual
O admin SHALL publicar, descartar, retirar do feed (descartar uma publicada) e voltar para
pendente cada citação. Ao publicar, a citação MUST aparecer no feed imediatamente.

#### Scenario: Publicar
- GIVEN uma citação pendente
- WHEN o admin publica
- THEN ela aparece no feed e o contador de pendentes diminui

#### Scenario: Retirar do feed
- GIVEN uma citação publicada
- WHEN o admin a descarta
- THEN ela sai do feed e o aviso diz "retirada do feed"

### Requirement: Publicar todas
O admin SHALL publicar de uma vez todas as pendentes, depois de confirmar. Se o conjunto de
pendentes mudou desde que a página foi aberta (citação nova, trocada ou removida), o sistema MUST
NOT publicar nada e MUST avisar o admin.

#### Scenario: Fila estável
- GIVEN 12 pendentes, inclusive em outras páginas
- WHEN o admin confirma "Publicar todas"
- THEN as 12 vão para o feed

#### Scenario: Robô mudou a fila
- GIVEN o admin abriu a fila com 12 pendentes e o robô criou mais uma
- WHEN o admin confirma "Publicar todas"
- THEN nenhuma é publicada e aparece o aviso de que a fila mudou

### Requirement: Excluir descartadas
O admin SHALL excluir permanentemente uma descartada ou todas, depois de confirmar. Citações que
já tiveram publicação em rede social MUST NOT ser excluídas. A fala de origem permanece analisada.

#### Scenario: Excluir todas
- GIVEN 8 descartadas, uma já publicada em rede social
- WHEN o admin confirma "Excluir todas"
- THEN 7 são apagadas e a outra permanece

#### Scenario: Excluída não volta sozinha
- GIVEN uma citação descartada foi excluída
- WHEN o robô roda de novo
- THEN a citação não é recriada, a não ser que o admin reanalise o período

### Requirement: Contador de pendentes
A navegação do painel SHALL mostrar, na aba da fila, quantas citações aguardam decisão, e
escondê-lo quando não houver nenhuma.

#### Scenario: Muitas pendentes
- GIVEN 150 pendentes
- WHEN o painel é exibido
- THEN o contador mostra "99+"

### Requirement: Avisos
Cada ação do painel SHOULD mostrar um aviso temporário com o resultado; erros MUST aparecer como
aviso de erro.

#### Scenario: Ação concluída
- WHEN o admin publica uma citação
- THEN aparece "Citação publicada no feed."
