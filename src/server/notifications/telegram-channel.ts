import type { ChannelRecipient, NotificationChannel, NotificationMessage } from "./channel";

export interface TelegramChannelConfig {
  token: string;
  baseUrl: string;
  timeoutMs: number;
  /** Инъекция fetch для тестов: реальная сеть в тестах не нужна. */
  fetchImpl?: typeof fetch;
}

/**
 * Telegram-канал через Bot API (`sendMessage`).
 *
 * Токен — только из env. В сообщении нет баллов и ответов. При ошибке
 * бросаем статус без токена и chatId, чтобы в логи не попадали секреты и
 * персональные данные.
 */
export class TelegramNotificationChannel implements NotificationChannel {
  readonly kind = "TELEGRAM" as const;

  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: TelegramChannelConfig) {
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async send(recipient: ChannelRecipient, message: NotificationMessage): Promise<void> {
    const chatId = recipient.telegramChatId;

    if (!chatId) return;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await this.fetchImpl(
        `${this.config.baseUrl}/bot${this.config.token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: `${message.subject}\n\n${message.text}\n\n${message.link}`,
            disable_web_page_preview: true,
          }),
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        throw new Error(`Telegram API ${response.status}`);
      }
    } finally {
      clearTimeout(timer);
    }
  }
}
