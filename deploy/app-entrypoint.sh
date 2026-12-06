#!/bin/sh
# Точка входа приложения: применяем миграции, при необходимости наполняем
# справочники (идемпотентно) и запускаем Next.js.
set -eu

echo "[entrypoint] применяю миграции Prisma…"
npx prisma migrate deploy

if [ "${RUN_SEED:-0}" = "1" ]; then
  echo "[entrypoint] наполняю справочники (upsert, безопасно повторять)…"
  npx prisma db seed
fi

echo "[entrypoint] запускаю приложение на 0.0.0.0:${PORT:-3000}…"
exec npx next start -H 0.0.0.0 -p "${PORT:-3000}"
