# Especificação

## Visão
Reunir falas de parlamentares acompanhados, com citação literal e link para assistir.
Não se publica vídeo, só texto e link.

## Etapas
1. **Feed público** (feito): filtros por parlamentar, tema, Casa, partido, período e busca; página por citação.
2. **Painel admin** (`/admin`, com login): parlamentares, temas, fila de aprovação.
3. **IA** (Gemini): escolhe o trecho e os temas; o código rejeita trecho que não seja literal.
4. **Senado e comissões.**
5. **Publicação:** Bluesky e Telegram; X opcional (pago, post com link custa mais).

## Painel de temas
- Preset inicial em `data/temas.json`.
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

## Dados (MySQL na etapa 2)
- parlamentares(id, casa, id_oficial, nome, partido, uf, ativo)
- temas(id, slug, nome, tipo, descricao, palavras_chave, ativo)
- falas(id, parlamentar_id, data, tipo, transcricao, link_transcricao, link_sessao, link_video)
- citacoes(id, fala_id, trecho, status) e citacao_temas
- publicacoes(citacao_id, canal, status, link)

## Deploy
Coolify: app Next + worker agendado + MySQL. Redis opcional.
