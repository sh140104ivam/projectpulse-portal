# syntax=docker/dockerfile:1
# Single-image build: React app is compiled, then served by the Express API (SERVE_CLIENT=true).

# ---------- 1) Build the frontend ----------
FROM node:20-bookworm-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
ARG VITE_API_URL=/api
ARG VITE_ENABLE_DEMO_LOGIN=true
ENV VITE_API_URL=$VITE_API_URL \
    VITE_ENABLE_DEMO_LOGIN=$VITE_ENABLE_DEMO_LOGIN
RUN npm run build

# ---------- 2) API runtime ----------
FROM node:20-bookworm-slim AS app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production \
    PORT=4000 \
    SERVE_CLIENT=true

# Install deps + generate the Prisma client first so this layer caches until package.json / schema change.
COPY backend/package*.json ./
COPY backend/prisma ./prisma
RUN npm install --omit=dev --no-audit --no-fund \
 && npx prisma generate

COPY backend/ ./
COPY --from=web /web/dist ./public
RUN chmod +x docker-entrypoint.sh

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["./docker-entrypoint.sh"]
