# Panel de una SOFOM de prueba. La URL de su socios-service va en API_URL al arrancar el contenedor.
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build && pnpm prune --prod

FROM base AS run
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/next.config.js ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
USER node
EXPOSE 4300
CMD ["node_modules/.bin/next", "start", "-p", "4300"]
