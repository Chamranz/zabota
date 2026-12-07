import { NextResponse } from "next/server";
import { getEnv } from "@/server/env";
import { confirmTelegramLink } from "@/server/notifications/service";

export const dynamic = "force-dynamic";

interface TelegramUpdate {
  message?: {
    text?: string;
    chat?: { id?: number | string };
  };
}

/**
 * Webhook Telegram-бота для привязки chatId.
 *
 * Ожидает сообщение вида `/start <код>`. Секрет проверяется по заголовку
 * `X-Telegram-Bot-Api-Secret-Token`, если задан `TELEGRAM_WEBHOOK_SECRET`.
 * Персональные данные и содержимое сообщений не логируются.
 */
export async function POST(request: Request) {
  const secret = getEnv().TELEGRAM_WEBHOOK_SECRET;

  if (secret) {
    const provided = request.headers.get("x-telegram-bot-api-secret-token");

    if (provided !== secret) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }
  }

  const update = (await request.json().catch(() => null)) as TelegramUpdate | null;
  const text = update?.message?.text ?? "";
  const chatId = update?.message?.chat?.id;
  const match = text.match(/^\/start\s+([A-Za-z0-9]+)/);

  if (!match || chatId === undefined) {
    return NextResponse.json({ ok: true });
  }

  await confirmTelegramLink(match[1] ?? "", String(chatId));

  return NextResponse.json({ ok: true });
}
