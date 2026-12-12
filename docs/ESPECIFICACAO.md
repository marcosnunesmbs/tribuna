# Especificação

## Visão
Reunir falas de parlamentares acompanhados, com citação literal e link para assistir.
Não se publica vídeo, só texto e link.

## Etapas
1. **Feed público** (feito): filtros por parlamentar, tema, Casa, partido, período e busca; página por citação.
2. **Painel admin** (`/admin`, com login): parlamentares, temas, fila de aprovação.
   Feito: senha única (`ADMIN_SENHA`), dados em MySQL, transcrições guardadas em `falas`.
   Falta: reprocessar discursos ao criar tema.
3. **IA** (feito): escolhe o trecho e os temas; o código rejeita trecho que não seja literal.
   Motores: Gemini e OpenRouter (chave de API), Claude Code e Antigravity (CLI, só local), ou
   palavras-chave. Execução manual ou periódica pelo painel (`/admin/robo`), ou pelo terminal.
   Decisões:
   - Coleta e seleção separadas: a coleta grava a fala; a seleção analisa as que têm `analisada_em` NULL.
     Fala com transcrição alterada volta para a seleção. Falas anteriores à IA ficaram como analisadas.
   - Uma citação por fala (o id vem do código oficial da fala).
   - Limite de falas analisadas por execução, para controlar custo; o resto fica para a próxima.
   - Erro do motor (rede, cota) não marca a fala: ela volta na próxima. Três erros seguidos param a rodada.
   - O agendador roda dentro do servidor do site (sem worker separado); a trava no MySQL impede duas
     execuções ao mesmo tempo, mesmo com vários processos.
4. **Senado e comissões.** Feito: Senado (plenário), com busca, importação e texto integral oficial. Falta: comissões (Câmara e Senado) e vídeo do Senado.
5. **Publicação:** Bluesky e Telegram; X opcional (pago, post com link custa mais).
6. **Projetos e votações** (em andamento; `openspec/changes/projetos-votacoes`): votações do Plenário das
   duas Casas com o voto de cada parlamentar, página por projeto acompanhado, explorador de votos, aba Votos
   no perfil e resultado no feed com aprovação do admin.
   Decisões:
   - Só o Plenário. Só projetos de mérito (PL, PLP, PEC, PDL, MPV, PLN, PLS); votação sem projeto fica de fora.
   - Projeto por sigla/número/ano, o mesmo nas duas Casas. Na apensação, vale o projeto citado na descrição.
   - Todos os projetos votados ficam no banco; o público só vê os que o admin marca para acompanhar.
   - Voto com partido e UF da época; ausentes da Câmara pelo cadastro do dia da coleta (limitação aceita).
   - Tipo da votação por regras sobre a descrição; o admin corrige, e a coleta não sobrescreve.
   - Resultado (título sem IA) só vai ao feed depois que o admin publica.
   - Coleta a cada 10 min com sessão em andamento, repasse à noite, pauta de manhã, situação 1x/dia.

## Painel de temas
- Preset inicial em `data/temas.json` (carregado no banco por `npm run migrar`).
- Adicionar, editar, desativar. Desativar não apaga citações já publicadas.
- Dois tipos:
  - `tema`: nome, descrição para a IA e palavras-chave.
  - `projeto`: projeto de lei específico (ex.: "PL 1234/2026"), com ementa, link oficial e apelidos.
- Ao criar, opção de reprocessar os discursos dos últimos N dias (exige guardar os discursos).
- A IA só escolhe entre os temas ativos; não cria temas.

## Painel de parlamentares
- Buscar na lista oficial e ativar. Remover apenas desativa.

## Fila de aprovação
- Status: pendente, publicada, descartada. Só "publicada" aparece no feed.
- Mostra o trecho junto do parágrafo inteiro. O trecho não é editável.

## Dados (MySQL; esquema completo em `db/esquema.sql`)
- parlamentares(id, casa, id_oficial, nome, partido, uf, ativo)
- temas(id, slug, nome, tipo, descricao, palavras_chave, ativo)
- falas(id, parlamentar_id, data, tipo, transcricao, link_transcricao, link_sessao, link_video)
- citacoes(id, fala_id, trecho, status) e citacao_temas
- publicacoes(citacao_id, canal, status, link)
- projetos(sigla, numero, ano, apelido, ementa, resumo, acompanhar, situação em cada Casa, na_pauta_em) e projeto_temas
- votacoes(casa, id_oficial, projeto_id, tipo, turno, aprovada, placar, quorum), votos, orientacoes
- resultados(votacao_id, status, titulo) e coletas_votacoes (histórico da coleta)

## Deploy
Coolify: app Next (com o agendador embutido) + MySQL. Chaves de IA no ambiente do app.
