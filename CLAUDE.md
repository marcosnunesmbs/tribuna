# Tribuna

Feed público de falas de parlamentares: citação literal e link para a fonte oficial.
Projeto independente, sem fins lucrativos. Nome provisório.

Responda e escreva textos de interface em português do Brasil. Nomes no código também em português.

## Comandos

    npm install
    npm run dev           # http://localhost:3000
    npm run importar      # últimos 30 dias; `npm run importar -- 7` para 7
    npm test              # testes do importador
    npm run build

## Estrutura

- `app/`: Next.js (App Router). `/` feed, `/citacao/[id]`, `/sobre`. CSS puro em `app/globals.css`.
- `lib/dados.ts`: única porta de acesso aos dados. `lib/filtros.ts`: filtros do feed.
- `scripts/extrair.mjs`: funções puras (trecho, temas, sessão). `scripts/importar.mjs`: coleta.
- `data/`: `parlamentares.json`, `temas.json`, `citacoes.exemplo.json`; `citacoes.json` é gerado (fora do git).
- `docs/ESPECIFICACAO.md`: etapas e decisões. Leia antes de começar uma etapa.

## Regras do produto

- A citação precisa existir palavra por palavra na transcrição oficial. Nunca reescrever,
  completar ou corrigir o texto, nem quando a IA entrar. Se não bater, descartar.
- Não baixar nem publicar vídeo: só texto e link.
- Dados de exemplo usam sempre parlamentares fictícios. Nunca inventar fala de pessoa real.
- Nada vai para a internet ou redes sociais sem aprovação de um admin (ainda não implementada).
- Remover parlamentar ou tema só desativa; o histórico publicado permanece.
- A IA escolhe apenas entre os temas ativos; não cria temas.
- O feed não cadastra visitantes nem coleta dados deles.

## API da Câmara (https://dadosabertos.camara.leg.br/api/v2)

- `/deputados/{id}/discursos` traz `transcricao` e `urlTexto`. Em amostra de dez/2026,
  `urlVideo`, `urlAudio` e `uriEvento` vieram vazios.
- A sessão é achada por data e hora em `/eventos?...&idOrgao=180` (plenário); `urlRegistro` é o YouTube.
- O importador só foi testado com resposta simulada. Confirmar com dados reais.

## Planejado (ainda não existe)

Painel `/admin` (parlamentares, temas, fila de aprovação), MySQL, seleção por Gemini,
Senado e comissões, publicação no Bluesky e Telegram (X opcional). Deploy no Coolify.
