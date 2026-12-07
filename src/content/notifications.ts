import type { NotificationTypeValue } from "@/core/notifications/types";

/**
 * Тексты уведомлений (экран 10 и каналы Email/Telegram).
 *
 * Источник — refer/design_rules.md, раздел 9. Голос — спокойный, на «ты»,
 * без эмодзи. Сообщения не содержат баллов, ответов и имён.
 */

export interface NotificationContent {
  /** Тема письма / заголовок сообщения. */
  subject: string;
  /** Короткий текст: наблюдение → объяснение → возможное действие. */
  body: string;
  /** Подпись кнопки-действия. */
  actionLabel: string;
  /** Относительный путь внутри приложения. */
  link: string;
}

export const NOTIFICATION_CONTENT: Record<NotificationTypeValue, NotificationContent> = {
  SURVEY_NEW: {
    subject: "Новый короткий опрос",
    body: "Мы подготовили новый короткий опрос о твоём состоянии на работе. Он займёт 3–5 минут.",
    actionLabel: "Пройти опрос",
    link: "/survey",
  },
  SURVEY_REMINDER: {
    subject: "Опрос ещё доступен",
    body: "Опрос этого периода ещё доступен. Если хочешь, вернись к нему — твой прогресс сохранён.",
    actionLabel: "Продолжить опрос",
    link: "/survey",
  },
  COLOR_CHANGED: {
    subject: "Состояние команды изменилось",
    body: "Состояние команды изменилось. Мы обновили результаты и рекомендации.",
    actionLabel: "Посмотреть светофор",
    link: "/leader",
  },
  HELP_SIGNAL: {
    subject: "Участнику команды нужна поддержка",
    body: "Один из участников команды сообщил, что ему нужна поддержка. Мы подготовили подсказку, как начать разговор.",
    actionLabel: "Открыть запрос",
    link: "/leader",
  },
};

/** Подпись отправителя в тексте уведомления. */
export const NOTIFICATION_SIGNATURE = "Забота. Замечать важное. Действовать вовремя.";
