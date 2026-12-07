import type { NotificationChannelValue } from "@/core/notifications/types";

/**
 * Интерфейс канала уведомлений.
 *
 * Канал умеет только отправлять готовое сообщение конкретному получателю.
 * Сборка текста, дедупликация и запись `Notification` — ответственность
 * сервиса, а не канала.
 */
export interface NotificationMessage {
  subject: string;
  text: string;
  /** Абсолютная ссылка на действие внутри приложения. */
  link: string;
}

/**
 * Получатель уведомления. Содержит и email, и chatId, чтобы один получатель
 * мог обслуживаться несколькими каналами без повторного чтения данных.
 */
export interface ChannelRecipient {
  email: string;
  telegramChatId: string | null;
}

export interface NotificationChannel {
  readonly kind: NotificationChannelValue;
  send(recipient: ChannelRecipient, message: NotificationMessage): Promise<void>;
}
