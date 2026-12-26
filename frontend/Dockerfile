# The site is rendered on Node: Caddy sends every page to this container on port 4000.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS run
ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# The renderer never needs root.
USER node
EXPOSE 4000
CMD ["node", "dist/soz/server/server.mjs"]
