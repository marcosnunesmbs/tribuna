# Tasks

## 1. Textos e links por rede

- [x] 1.1 Criar `lib/compartilhar.ts` com `linkCompartilhado(id, rede)`, `textoCompartilhado(c, rede)` e as URLs de intenção de WhatsApp, Telegram, X, Bluesky e Facebook; verificar com `npx tsc --noEmit`
- [x] 1.2 Escrever testes (trecho curto e longo no X e no Bluesky, WhatsApp completo, Facebook só link, marca `de` por rede, contagem por grafema com acento e emoji) e verificar que `npm test` passa

## 2. Botão

- [x] 2.1 Criar `app/componentes/Compartilhar.tsx` (menu em `<details>` com links normais, nativo no celular, Copiar link com confirmação, Baixar imagem, gancho `aoCompartilhar(rede)` vazio); verificar no navegador em largura de computador e de celular
- [x] 2.2 Usar o botão no `Card` (feed e página da citação); verificar que nenhuma requisição vai a domínio de rede social ao carregar a página (aba Rede do navegador)
- [x] 2.3 Confirmar que `/citacao/{id}?de=wa` abre igual e mantém o canônico sem `?de=`; verificar no HTML

## 3. Imagens

- [x] 3.1 Extrair o layout do card em `lib/og.tsx` para uma função que recebe largura e altura, com cor da Casa e endereço impresso; verificar o PNG 1200×630 de uma citação da Câmara e uma do Senado
- [x] 3.2 Criar `app/citacao/[id]/quadrado/route.tsx` (1080×1080, `Content-Disposition` com nome legível, 404 se não publicada); verificar baixando pelo botão e com `curl -I` numa pendente
- [x] 3.3 Aplicar `Cache-Control: public, max-age=3600, s-maxage=86400` nas duas imagens; verificar o cabeçalho com `curl -I` em `npm run build && npm start`
- [x] 3.4 Conferir que o maior trecho publicado cabe inteiro nos dois formatos e que o PNG 1200×630 continua abaixo de 300 KB; verificar medindo os arquivos

## 4. Documentação e integração

- [x] 4.1 Atualizar `CLAUDE.md` (botão, formatos por rede, `?de=`, imagem quadrada, regra de nunca cortar o trecho) e verificar que os caminhos citados existem
- [x] 4.2 Rodar `npx tsc --noEmit`, `npm test` e `npm run build` sem erros

## Workflow follow-up

- Depois do deploy, testar a prévia real em WhatsApp, Telegram, X, Bluesky e Facebook (ferramentas
  de depuração de cada rede) com uma citação de trecho curto e uma de trecho longo.
- Arquivar a change depois da revisão (`openspec archive botao-compartilhar`).
