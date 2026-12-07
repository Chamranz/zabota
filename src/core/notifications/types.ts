/**
 * Типы слоя уведомлений.
 *
 * Здесь только безопасные служебные данные: тип, канал, ссылка и
 * идентификаторы цикла/сигнала. Ни баллов, ни ответов, ни имён, ни адресов
 * электронной почты — это инвариант приватности задачи 15.
 */

export const NOTIFICATION_TYPES = [
  "SURVEY_NEW",
  "SURVEY_REMINDER",
  "COLOR_CHANGED",
  "HELP_SIGNAL",
] as const;

export type NotificationTypeValue = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_CHANNELS = ["EMAIL", "TELEGRAM"] as const;

export type NotificationChannelValue = (typeof NOTIFICATION_CHANNELS)[number];

export type TrafficColorValue = "GREEN" | "YELLOW" | "RED";

/**
 * Безопасный payload уведомления. Whitelisted поля: ключ дедупликации, ссылка
 * и идентификаторы цикла/сигнала. Персональных данных здесь быть не должно.
 *
 * Объявлен как type-alias (а не interface), чтобы быть совместимым с
 * `Prisma.InputJsonValue` без приведения типов.
 */
export type NotificationPayload = {
  dedupeKey: string;
  link: string;
  cycleId?: string;
  signalId?: string;
  color?: TrafficColorValue;
};
