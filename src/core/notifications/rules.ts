import type { CycleStatusValue } from "@/core/survey/types";
import type { NotificationChannelValue, TrafficColorValue } from "./types";

/**
 * Правила «когда и кому» отправлять уведомления.
 *
 * Чистые функции без I/O: их вызывают сервис и тик-триггер. Дедупликация
 * выражается ключом `<TYPE>:<cycleId|signalId>`, который хранится в
 * `Notification.dedupeKey` и защищён уникальным индексом.
 */

/** Напоминание отправляется через 2 дня после старта цикла, пока окно открыто. */
export const REMINDER_DELAY_MS = 2 * 24 * 60 * 60 * 1000;

export interface ReminderCycle {
  status: CycleStatusValue;
  startsAt: Date;
  windowEndsAt: Date;
}

/** Напоминание актуально только для активного цикла и только внутри окна. */
export function isReminderDue(cycle: ReminderCycle, now: Date): boolean {
  if (cycle.status !== "ACTIVE") return false;

  const dueAt = cycle.startsAt.getTime() + REMINDER_DELAY_MS;
  const moment = now.getTime();

  return moment >= dueAt && moment <= cycle.windowEndsAt.getTime();
}

/** Уведомляем о смене цвета только при переходе в жёлтый или красный (Р-3). */
export function shouldNotifyColor(color: TrafficColorValue | null | undefined): boolean {
  return color === "YELLOW" || color === "RED";
}

export function surveyNewDedupeKey(cycleId: string): string {
  return `SURVEY_NEW:${cycleId}`;
}

export function surveyReminderDedupeKey(cycleId: string): string {
  return `SURVEY_REMINDER:${cycleId}`;
}

/** Смена цвета — не чаще раза за цикл, поэтому ключ зависит только от цикла. */
export function colorChangedDedupeKey(cycleId: string): string {
  return `COLOR_CHANGED:${cycleId}`;
}

export function helpSignalDedupeKey(signalId: string): string {
  return `HELP_SIGNAL:${signalId}`;
}

export interface ChannelPreferenceInput {
  emailEnabled: boolean;
  telegramEnabled: boolean;
  telegramChatId: string | null;
}

/**
 * Включённые каналы по настройкам пользователя. Telegram требует привязанный
 * `telegramChatId`: без него канал не отправляет, даже если включён.
 */
export function selectEnabledChannels(
  pref: ChannelPreferenceInput,
): NotificationChannelValue[] {
  const channels: NotificationChannelValue[] = [];

  if (pref.emailEnabled) channels.push("EMAIL");
  if (pref.telegramEnabled && pref.telegramChatId) channels.push("TELEGRAM");

  return channels;
}
