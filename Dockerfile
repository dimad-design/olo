# syntax=docker/dockerfile:1
# Voice agent image for LiveKit Cloud (`lk agent create` / `lk agent deploy` from the repo root).
# Based on LiveKit's Node.js template, adapted to the pnpm workspace.

ARG NODE_VERSION=26
FROM node:${NODE_VERSION}-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

# The LiveKit native core reads the system trust store, which slim images don't ship.
RUN apt-get update -qq && apt-get install --no-install-recommends -y ca-certificates && rm -rf /var/lib/apt/lists/*

# Node 26 no longer bundles corepack.
RUN npm install -g pnpm@11.25.0

FROM base AS build
WORKDIR /app

# Every workspace manifest is needed for --frozen-lockfile, even for packages we don't install.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/agent/package.json apps/agent/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @tutor/agent...

COPY packages/shared packages/shared
COPY apps/agent apps/agent

FROM base

ARG UID=10001
RUN adduser \
    --disabled-password \
    --gecos "" \
    --home "/app" \
    --shell "/sbin/nologin" \
    --uid "${UID}" \
    appuser

COPY --from=build --chown=appuser:appuser /app /app
USER appuser
WORKDIR /app/apps/agent
ENV NODE_ENV=production

CMD ["node", "src/agent.ts", "start"]
