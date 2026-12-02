# syntax=docker/dockerfile:1
ARG NODE_VERSION=24

# ---- base: Node + pnpm (version pinned by "packageManager" in package.json) ----
FROM node:${NODE_VERSION}-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./

# ---- prod-deps: runtime dependencies only ----
FROM base AS prod-deps
RUN --mount=type=cache,id=pnpm-store,target=/pnpm-store \
    pnpm install --frozen-lockfile --prod --store-dir=/pnpm-store

# ---- runtime: minimal image, no pnpm, no dev dependencies ----
FROM node:${NODE_VERSION}-alpine AS runtime
ENV PORT=3000
WORKDIR /app
COPY package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY src ./src

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1

# Node runs the TypeScript sources directly (native type stripping), so there is no build step.
# Run node directly (not via a package manager) so SIGTERM reaches the app for graceful shutdown.
CMD ["node", "src/index.ts"]
