# MaxFlow Gateway 2.39.0: Evolution API 2.4.0-rc3 (pinned commit below) with maxflow-2.39.0.patch:
#   - no license-server activation, heartbeat or 503 gate (the gateway runs privately behind MaxFlow);
#   - Baileys 7.2.3 (security fix from 7.2.2; message-resend fixes from 7.2.1 to 7.2.3);
#   - version 2.39.0.
# rc3 already answers a resend request it can't serve with nothing instead of an empty message (PR #2728's bug).
# To move to a newer upstream: change REF, re-make the patch against it, check the release notes' upgrade steps.
# The build stages below follow upstream's own Dockerfile.
ARG NODE_IMAGE=node:24.24.0-alpine3.24@sha256:0a86784c21bbebb1d901d01fcfb06659da580c0d7e81a712d93e4fa2fb3a89f0

FROM ${NODE_IMAGE} AS source
RUN apk add --no-cache git
ARG REF=7f47e3f627982fe412a5469fa563911a7c263a3a
WORKDIR /src
RUN git init -q && git fetch -q --depth 1 https://github.com/evolution-foundation/evolution-api.git $REF && git checkout -q FETCH_HEAD
COPY maxflow-2.39.0.patch .
RUN git apply maxflow-2.39.0.patch

FROM ${NODE_IMAGE} AS builder
RUN apk add --no-cache git ffmpeg wget curl bash openssl
WORKDIR /evolution
COPY --from=source /src/package.json /src/package-lock.json /src/tsconfig.json /src/tsup.config.ts /src/prisma.config.ts ./
COPY --from=source /src/patches ./patches
RUN npm ci --silent && npx patch-package
COPY --from=source /src/src ./src
COPY --from=source /src/public ./public
COPY --from=source /src/prisma ./prisma
COPY --from=source /src/manager ./manager
COPY --from=source /src/.env.example ./.env
COPY --from=source /src/runWithProvider.js ./
COPY --from=source /src/Docker ./Docker
RUN chmod +x ./Docker/scripts/* && dos2unix ./Docker/scripts/* && ./Docker/scripts/generate_database.sh
# Upstream's `npm run build` also emits ESM copies and source maps of every file, which runs out of memory on a
# 4 GB machine. The gateway only runs the CommonJS dist/main.js.
ENV NODE_OPTIONS=--max-old-space-size=2048
RUN npx tsc --noEmit && npx tsup --format cjs --no-sourcemap
ENV NODE_OPTIONS=

FROM ${NODE_IMAGE}
RUN apk add --no-cache tzdata ffmpeg bash openssl
ENV TZ=UTC DOCKER_ENV=true
WORKDIR /evolution
COPY --from=builder /evolution/package.json /evolution/package-lock.json /evolution/prisma.config.ts /evolution/runWithProvider.js /evolution/tsup.config.ts ./
COPY --from=builder /evolution/node_modules ./node_modules
COPY --from=builder /evolution/dist ./dist
COPY --from=builder /evolution/prisma ./prisma
COPY --from=builder /evolution/manager ./manager
COPY --from=builder /evolution/public ./public
COPY --from=builder /evolution/.env ./.env
COPY --from=builder /evolution/Docker ./Docker
COPY --from=source /src/LICENSE /src/NOTICE ./
EXPOSE 8080
ENTRYPOINT ["/bin/bash", "-c", ". ./Docker/scripts/deploy_database.sh && npm run start:prod"]
