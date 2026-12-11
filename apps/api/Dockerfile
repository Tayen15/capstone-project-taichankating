# Build dari root repo: docker build -f apps/api/Dockerfile .
FROM oven/bun:1.4-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile --production --filter @taichan/api

FROM oven/bun:1.4-alpine
ARG VERSION=dev
ARG REVISION=unknown
LABEL org.opencontainers.image.title="taichan-api" \
      org.opencontainers.image.version=$VERSION \
      org.opencontainers.image.revision=$REVISION \
      org.opencontainers.image.source="https://github.com/Tayen15/capstone-project-taichankating"
WORKDIR /app
# Filesystem container boleh read-only: matikan cache transpiler Bun yang menulis ke disk.
ENV NODE_ENV=production BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY package.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
WORKDIR /app/apps/api
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["bun", "src/index.ts"]
