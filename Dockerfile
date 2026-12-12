# Imagem do Tribuna (site + painel + robô e coleta de votações no mesmo processo).
# O banco fica fora: aponte DATABASE_URL para um MySQL existente. Ver docker-compose.yml.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Endereço público: entra nos links absolutos das meta tags e das imagens de compartilhamento.
ARG SITE_URL=http://localhost:3000
ENV SITE_URL=$SITE_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 TZ=America/Sao_Paulo
# Tudo do build: .next, node_modules de produção, public, assets/fontes (imagens), db/esquema.sql e scripts/
# (npm run banco, importar e votacoes também rodam dentro do contêiner).
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
# BANCO_AO_INICIAR=1 (padrão): aplica o esquema e as alterações (idempotente) antes de subir o site.
CMD ["sh", "-c", "if [ \"${BANCO_AO_INICIAR:-1}\" = \"1\" ]; then node scripts/banco.mjs || exit 1; fi; exec node_modules/.bin/next start"]
