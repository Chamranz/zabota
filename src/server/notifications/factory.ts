import type { NotificationChannelValue } from "@/core/notifications/types";
import { getEmailSender } from "../auth/email";
import { getEnv, isProduction } from "../env";
import type { NotificationChannel } from "./channel";
import { ConsoleNotificationChannel } from "./console-channel";
import { EmailNotificationChannel } from "./email-channel";
import { TelegramNotificationChannel } from "./telegram-channel";

export type ChannelRegistry = Partial<Record<NotificationChannelValue, NotificationChannel>>;

let registry: ChannelRegistry | null = null;

/**
 * Каналы уведомлений из окружения.
 *
 * - EMAIL — поверх [`getEmailSender`](../auth/email.ts) (RuSender/SMTP/console);
 * - TELEGRAM — Bot API, если задан `TELEGRAM_BOT_TOKEN`;
 * - в тестах и в dev без токена — console-фолбэк (реальной отправки нет);
 * - в production без токена Telegram-канал отсутствует, и такие уведомления
 *   просто не отправляются.
 */
export function getNotificationChannels(): ChannelRegistry {
  if (registry) return registry;

  const env = getEnv();

  if (process.env.NODE_ENV === "test") {
    registry = {
      EMAIL: new ConsoleNotificationChannel("EMAIL"),
      TELEGRAM: new ConsoleNotificationChannel("TELEGRAM"),
    };
    return registry;
  }

  const channels: ChannelRegistry = {
    EMAIL: new EmailNotificationChannel(getEmailSender()),
  };

  if (env.TELEGRAM_BOT_TOKEN) {
    channels.TELEGRAM = new TelegramNotificationChannel({
      token: env.TELEGRAM_BOT_TOKEN,
      baseUrl: env.TELEGRAM_API_BASE_URL ?? "https://api.telegram.org",
      timeoutMs: env.TELEGRAM_TIMEOUT_MS ?? 10_000,
    });
  } else if (!isProduction()) {
    channels.TELEGRAM = new ConsoleNotificationChannel("TELEGRAM");
  }

  registry = channels;
  return channels;
}

/** Сброс кэша фабрики: нужен в тестах и при смене env. */
export function resetNotificationChannels(): void {
  registry = null;
}
