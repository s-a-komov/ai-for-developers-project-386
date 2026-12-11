# syntax=docker/dockerfile:1

# For environments behind a TLS-intercepting proxy, build with:
#   docker build --build-arg INSECURE_TLS=true -t <tag> .
# The default stays strict.
FROM node:26-bookworm-slim AS base
ARG INSECURE_TLS=false
WORKDIR /app
RUN if [ "$INSECURE_TLS" = "true" ]; then npm config set strict-ssl false; fi \
 && npm install -g pnpm@12.6.0

FROM base AS deps
ARG INSECURE_TLS=false
COPY package.json pnpm-lock.yaml ./
RUN if [ "$INSECURE_TLS" = "true" ]; then export NODE_TLS_REJECT_UNAUTHORIZED=0; fi \
 && pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm build

FROM base AS prod-deps
ARG INSECURE_TLS=false
COPY package.json pnpm-lock.yaml ./
RUN if [ "$INSECURE_TLS" = "true" ]; then export NODE_TLS_REJECT_UNAUTHORIZED=0; fi \
 && pnpm install --prod --frozen-lockfile

FROM node:26-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node server ./server
COPY --chown=node:node src/shared ./src/shared
COPY --from=build --chown=node:node /app/dist ./dist

USER node
EXPOSE 3000
CMD ["node", "server/production.ts"]
