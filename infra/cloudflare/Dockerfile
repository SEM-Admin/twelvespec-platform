# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS build
ENV NEXT_TELEMETRY_DISABLED=1 TWELVESPEC_ROOT=/app
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node . .
# Optional local managed-environment CA is never copied into image layers.
RUN --mount=type=secret,id=proxy_ca,uid=1000,gid=1000,mode=0400 \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi \
    && npm ci --strict-ssl=true --cache=/tmp/twelvespec-npm-cache \
    && rm -rf /tmp/twelvespec-npm-cache \
    && npm run build \
    && npm pkg delete devDependencies \
    && npm prune --omit=dev --omit=peer --ignore-scripts --no-audit --no-fund \
    && rm -rf /home/node/.npm .local apps/os/.next/cache apps/shop/.next/cache

# Removing build-only roots also removes optional test peers of Next/Better Auth.
# Keep compiler/test tooling and intermediate build layers out of the runtime.
FROM node:24-bookworm-slim AS application
COPY --from=build --chown=node:node /app /app
WORKDIR /app
USER node
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TWELVESPEC_ROOT=/app
EXPOSE 3000 3001

# Only the reviewed production candidate explicitly selects this target.
FROM application AS commercial
ENV TWELVESPEC_ENV=production TWELVESPEC_PREVIEW=0
CMD ["node", "--import", "tsx", "scripts/commercial-runtime.ts"]

# Keep the existing default CI/development image behavior unchanged.
FROM application AS runtime
ENV TWELVESPEC_PREVIEW=1
CMD ["node", "--import", "tsx", "scripts/preview-runtime.ts"]
