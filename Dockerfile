# Monorepo Dockerfile for @vahedban/app (Port 3300)
ARG NODE_IMAGE=node:24.22.3-bookworm-slim

FROM ${NODE_IMAGE} AS dependencies
WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmjs.org
RUN --mount=type=cache,target=/root/.npm \
    npm install -g pnpm@12.5.1 --registry="$NPM_REGISTRY" --no-audit --no-fund
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/app/package.json apps/app/package.json
COPY apps/website/package.json apps/website/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/payments/package.json packages/payments/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm config set registry "$NPM_REGISTRY" && \
    pnpm config set minimum-release-age 0 && \
    pnpm config set fetch-retries 5 && \
    pnpm config set fetch-retry-mintimeout 20000 && \
    pnpm config set fetch-retry-maxtimeout 120000 && \
    pnpm install --frozen-lockfile

FROM dependencies AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
# Static compilation does not connect to the runtime database.
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
    BETTER_AUTH_SECRET=build-placeholder-secret-32-chars-minimum \
    pnpm --filter @vahedban/app build

FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3300 \
    CHAT_UPLOAD_DIR=/app/data/chat-uploads
RUN mkdir -p /app/data /app/apps/app/.next && chown -R node:node /app
COPY --from=builder --chown=node:node /app/apps/app/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/app/.next/static ./apps/app/.next/static
COPY --from=builder --chown=node:node /app/apps/app/public ./apps/app/public
# Keep the complete migration packages & SQL folder for entrypoint migrations.
COPY --from=dependencies --chown=node:node /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
COPY --from=dependencies --chown=node:node /app/node_modules/postgres ./node_modules/postgres
COPY --from=builder --chown=node:node /app/packages/db/drizzle/postgresql ./drizzle/postgresql
COPY --from=builder --chown=node:node /app/scripts/production ./scripts/production
USER node
EXPOSE 3300
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3300/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "scripts/production/start.mjs"]
