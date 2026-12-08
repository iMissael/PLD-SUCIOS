# Módulo satélite de una SOFOM de prueba (acreditados, empleados, caja). Una imagen sirve para todas: cada SOFOM es
# un contenedor con su propia base (DB_NAME) y su puerto.
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN pnpm run build && pnpm prune --prod

FROM base AS run
ENV NODE_ENV=production PORT=3001
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY docker ./docker
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1
ENTRYPOINT ["sh", "./docker/entrypoint.sh"]
