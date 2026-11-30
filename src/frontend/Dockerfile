# ==============================================================================
# Knowledge Hub — Frontend Dockerfile (Angular 20 + Nginx)
# ==============================================================================

# Estágio 1: Build da SPA Angular
FROM node:20-alpine AS build
WORKDIR /app

# Ativar pnpm versão 9 (compatível com o pnpm-lock.yaml versão 9.0)
RUN corepack enable && corepack prepare pnpm@9 --activate

# Copiar manifests de pacotes para cache de dependências
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copiar todo o código-fonte e compilar para produção
COPY . .
RUN pnpm run build

# Estágio 2: Nginx Web Server
FROM nginx:alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
