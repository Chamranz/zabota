import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getEnv } from "@/server/env";
import { runNotificationTick } from "@/server/notifications/tick";

export const dynamic = "force-dynamic";

/** Сравнение секретов без утечки по времени. */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  if (left.length !== right.length) return false;

  return timingSafeEqual(left, right);
}

/**
 * Оппортунистический запуск уведомлений (напоминания через 2 дня и смена
 * цвета) для всех активных циклов.
 *
 * Защищён `CRON_SECRET`: заголовок `Authorization: Bearer <secret>` или
 * `?secret=<secret>`. Если секрет не задан, эндпоинт выключен (503).
 * Настоящий worker/cron — задача 17.
 */
export async function GET(request: Request) {
  const secret = getEnv().CRON_SECRET;

  if (!secret) {
    return NextResponse.json({ status: "disabled" }, { status: 503 });
  }

  const header = request.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const query = new URL(request.url).searchParams.get("secret") ?? "";

  if (!safeEqual(bearer, secret) && !safeEqual(query, secret)) {
    return NextResponse.json({ status: "forbidden" }, { status: 403 });
  }

  const result = await runNotificationTick();

  return NextResponse.json({ status: "ok", ...result });
}
