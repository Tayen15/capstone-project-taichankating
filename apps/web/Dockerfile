# Build dari root repo: docker build -f apps/web/Dockerfile --build-arg PUBLIC_API_URL=https://api.example.com .
FROM oven/bun:1.4-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile --filter @taichan/web
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY apps/web ./apps/web
ARG PUBLIC_API_URL=http://localhost:3000
ARG PUBLIC_SITE_URL
ENV PUBLIC_API_URL=$PUBLIC_API_URL PUBLIC_SITE_URL=$PUBLIC_SITE_URL
RUN cd apps/web && bun run build

# Hasil build statis, cukup dilayani nginx.
FROM nginx:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:4321/kasir/ >/dev/null || exit 1
