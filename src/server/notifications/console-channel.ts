import type { NotificationChannelValue } from "@/core/notifications/types";
import type { ChannelRecipient, NotificationChannel, NotificationMessage } from "./channel";

/**
 * Dev/тестовый канал: выводит только тему и текст сообщения.
 * Адрес почты и chatId не логируем — это персональные данные.
 */
export class ConsoleNotificationChannel implements NotificationChannel {
  readonly kind: NotificationChannelValue;

  constructor(kind: NotificationChannelValue) {
    this.kind = kind;
  }

  async send(_recipient: ChannelRecipient, message: NotificationMessage): Promise<void> {
    console.info(`[notify:${this.kind}] subject="${message.subject}"\n${message.text}`);
  }
}
