# Tribuna

Feed público de falas de parlamentares, com link para a fonte oficial.

## Rodar

1. Copie `.env.example` para `.env.local` e preencha `DATABASE_URL` (MySQL 8) e `ADMIN_SENHA`.
2. Prepare o banco e rode:

        npm install
        npm run banco         # cria as tabelas que faltarem (não apaga nada)
        npm run migrar        # só num banco novo: carrega parlamentares e temas iniciais
        npm run importar      # falas reais dos últimos 30 dias (Câmara)
        npm run dev           # http://localhost:3000

Todos os dados ficam no MySQL. `data/parlamentares.json` e `data/temas.json` são só a carga
inicial do `npm run migrar`; o app não lê esses arquivos.

## Páginas públicas

- `/`: feed com busca e filtros.
- `/citacao/{id}`: a citação com o parágrafo completo e as fontes oficiais.
- `/parlamentar/{casa}/{id}-{nome}`: todas as citações publicadas de um parlamentar.
- `/tema/{tema}`: todas as citações publicadas sobre um tema ou projeto de lei.
- `/sobre`, `/sitemap.xml` e `/robots.txt`.

Cada página tem imagem própria para redes sociais. Defina `SITE_URL` com o endereço público em
produção: links, imagens e sitemap usam esse endereço.

## Painel (`/admin`)

Acesse http://localhost:3000/admin com a `ADMIN_SENHA`. Sem ela, o painel fica desligado.

- **Fila:** as falas importadas chegam como pendentes; só as publicadas aparecem no feed.
- **Temas:** criar, editar e desativar (tema ou projeto de lei).
- **Parlamentares:** buscar na lista oficial da Câmara, acompanhar e desativar.

O importador guarda a transcrição inteira de cada fala (tabela `falas`), para reprocessar no futuro.
Ele não mexe em citação já publicada ou descartada.

Testes do importador: `npm test`

## Limitações atuais

- Câmara e Senado, só discursos de plenário (sem comissões). No Senado, a API não informa a hora da fala nem o vídeo, então essas citações saem sem minutagem.
- A escolha do trecho é feita por IA (Gemini, OpenRouter, Claude Code ou Antigravity) ou por palavras-chave,
  configurável em `/admin/robo`. Toda citação passa pela fila do painel antes de ir ao feed.
- O painel tem senha única.
- Na Câmara, o vídeo de cada fala vem da página da sessão, que a Câmara publica horas depois; até
  lá, o link é o da sessão no YouTube.

Próximos passos em `docs/ESPECIFICACAO.md`.
