# Tribuna

Feed público de falas de parlamentares, com link para a fonte oficial.

## Rodar

    npm install
    npm run importar      # falas reais dos últimos 30 dias (Câmara)
    npm run dev           # http://localhost:3000

Sem o `importar`, o feed mostra dados fictícios de exemplo.

- Parlamentares acompanhados: `data/parlamentares.json`
- Temas e palavras-chave: `data/temas.json`
- Testes do importador: `npm test`

## Limitações atuais

- Só Câmara, só discursos de plenário (sem Senado e sem comissões).
- A escolha do trecho é por palavras-chave, sem IA e sem aprovação humana.
  **Não publique na internet antes de existir a aprovação.**
- A API não informa o vídeo de cada discurso: o link é o da sessão, achado por data e hora.

Próximos passos em `docs/ESPECIFICACAO.md`.
