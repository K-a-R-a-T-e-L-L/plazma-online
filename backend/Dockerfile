FROM node:24.12.0-bookworm-slim AS dependencies
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/

FROM dependencies AS build
RUN --mount=type=cache,id=plazma-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter backend --fetch-timeout=240000
COPY backend/ backend/
RUN pnpm --filter backend build

FROM dependencies AS production
RUN --mount=type=cache,id=plazma-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter backend --prod --fetch-timeout=240000

FROM node:24.12.0-bookworm-slim AS runtime
WORKDIR /app/backend
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001
COPY --from=production /app/node_modules/ /app/node_modules/
COPY --from=production /app/backend/node_modules/ ./node_modules/
COPY --from=build /app/backend/dist/ ./dist/
COPY backend/migrations/ ./migrations/
COPY backend/data/ ./data/
USER node
EXPOSE 3001
CMD ["sh", "-ec", "node dist/database/migrate.js && node dist/database/seed.js && exec node dist/main.js"]
