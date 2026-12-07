# syntax=docker/dockerfile:1

# --- Зависимости ---------------------------------------------------------
FROM node:22-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci

# --- Сборка --------------------------------------------------------------
FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# --- Рантайм -------------------------------------------------------------
FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# curl — для healthcheck, ca-certificates — для SMTP/LLM по TLS, openssl — утилиты.
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*

# node_modules с уже сгенерированным Prisma Client, сборка, схема и миграции.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
# Статика из public/ отдаётся `next start` в рантайме: логотип, аватары,
# иконки, волны, иллюстрации. Без неё все /brand/* отдают 404.
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
# Seed читает контент каталога из src (tsx + алиасы @/*), поэтому исходники и
# tsconfig нужны и в рантайме — иначе `prisma db seed` падает с MODULE_NOT_FOUND.
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY deploy/app-entrypoint.sh /app/deploy/app-entrypoint.sh
RUN chmod +x /app/deploy/app-entrypoint.sh

EXPOSE 3000

CMD ["/app/deploy/app-entrypoint.sh"]
