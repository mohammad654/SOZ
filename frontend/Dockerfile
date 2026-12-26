# Soz Publishing - the rendered site.
# Two stages: Node builds the browser bundle and the server bundle, then a plain Node image runs
# the server bundle. No source, no node_modules for building, and never root.

FROM node:26-alpine AS build
WORKDIR /build

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build --chown=node:node /build/dist/soz-frontend ./dist/soz-frontend

USER node
EXPOSE 4000
ENV PORT=4000

CMD ["node", "dist/soz-frontend/server/server.mjs"]
