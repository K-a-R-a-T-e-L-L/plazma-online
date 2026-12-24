FROM node:24.12.0-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@11.25.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
RUN --mount=type=cache,id=plazma-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prefer-offline --filter frontend --fetch-timeout=240000

COPY frontend/ frontend/
ARG API_ORIGIN=http://backend:3001
ENV API_ORIGIN=${API_ORIGIN} NEXT_STANDALONE=1
RUN pnpm --filter frontend build \
    && if [ -d frontend/public ]; then cp -r frontend/public frontend/.next/standalone/frontend/; fi

FROM node:24.12.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/frontend/.next/standalone/ ./
COPY --from=build --chown=node:node /app/frontend/.next/static/ ./frontend/.next/static/
USER node
EXPOSE 3000
CMD ["node", "frontend/server.js"]
