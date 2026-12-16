# Production image of the web app (site jeunes, espace référent, back-office, cron endpoints).
# Build from the repository root: docker build -f apps/web/Dockerfile -t tumeplay-web .
FROM node:22-alpine AS base
# Pin the exact pnpm of package.json#packageManager; pnpm's self-managed version download would look
# for a binary that pnpm-lock.yaml does not list.
ENV npm_config_manage_package_manager_versions=false \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1 \
    DO_NOT_TRACK=1
RUN npm install -g pnpm@10.32.0 turbo@2.11.14
WORKDIR /app

FROM base AS pruner
COPY . .
RUN turbo prune @repo/web --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
# The build reaches no database and keeps no secret: these values only satisfy the env validation.
RUN DATABASE_URI=postgresql://build:build@127.0.0.1:1/build \
    PAYLOAD_SECRET=build-time-placeholder-never-used-at-runtime \
    PHONE_HASH_SECRET=build-time-placeholder-never-used-at-runtime \
    pnpm turbo run build --filter=@repo/web

FROM node:22-alpine AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    MEDIA_DIR=/data/media
WORKDIR /app
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public
RUN rm -f apps/web/.env && mkdir -p /data/media && chown node:node /data/media
VOLUME ["/data/media"]
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
