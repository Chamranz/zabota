import { randomBytes } from "node:crypto";
import { NOTIFICATION_CONTENT } from "@/content/notifications";
import { buildSafePayload } from "@/core/notifications/payload";
import {
  colorChangedDedupeKey,
  helpSignalDedupeKey,
  selectEnabledChannels,
  shouldNotifyColor,
  surveyNewDedupeKey,
  surveyReminderDedupeKey,
} from "@/core/notifications/rules";
import type {
  NotificationPayload,
  NotificationTypeValue,
  TrafficColorValue,
} from "@/core/notifications/types";
import {
  createNotification,
  deleteNotification,
  existsNotification,
  findPreferenceByTelegramLinkCode,
  getNotificationPreference,
  markNotificationSent,
  setTelegramChatId,
  setTelegramLinkCode,
  upsertNotificationPreference,
} from "@/db/notification/repository";
import {
  findCycleMemberContacts,
  findCyclePendingContacts,
  findTeamLeaderContact,
  type RecipientContact,
} from "@/db/notification/recipients";
import { getEnv } from "../env";
import type { NotificationMessage } from "./channel";
import { getNotificationChannels, type ChannelRegistry } from "./factory";

/**
 * Сервис уведомлений: получатели → настройки → дедуп → безопасный payload →
 * отправка по включённым каналам → запись `Notification`.
 *
 * Никаких баллов, ответов и имён: payload содержит только ссылку, ключ
 * дедупликации и идентификаторы цикла/сигнала. Получатели и адреса почты
 * читаются в `db/notification/recipients.ts` и не логируются.
 */

export interface NotifyOptions {
  /** Инъекция каналов для тестов; по умолчанию — фабрика из env. */
  channels?: ChannelRegistry;
}

function absoluteLink(path: string): string {
  const base = getEnv().APP_URL.replace(/\/+$/, "");
  return `${base}${path}`;
}

function buildMessage(type: NotificationTypeValue): NotificationMessage {
  const content = NOTIFICATION_CONTENT[type];

  return {
    subject: content.subject,
    text: content.body,
    link: absoluteLink(content.link),
  };
}

interface DispatchInput {
  type: NotificationTypeValue;
  recipient: RecipientContact;
  payload: NotificationPayload;
  channels?: ChannelRegistry;
}

/**
 * Отправка одному получателю по всем включённым каналам.
 *
 * Сначала создаём «заявку» (`sentAt = null`) — это атомарно защищает от
 * гонок через уникальный индекс. Затем отправляем и отмечаем `sentAt`.
 * При сбое канала заявку снимаем, чтобы уведомление можно было повторить.
 * Сбой канала не пробрасывается наружу и не логируется.
 */
async function dispatchToRecipient(input: DispatchInput): Promise<number> {
  const channels = input.channels ?? getNotificationChannels();
  const enabled = selectEnabledChannels({
    emailEnabled: input.recipient.emailEnabled,
    telegramEnabled: input.recipient.telegramEnabled,
    telegramChatId: input.recipient.telegramChatId,
  });

  if (enabled.length === 0) return 0;

  const message = buildMessage(input.type);
  const sentAt = new Date();
  let sent = 0;

  for (const kind of enabled) {
    const channel = channels[kind];

    if (!channel) continue;

    const already = await existsNotification(
      input.recipient.userId,
      input.type,
      kind,
      input.payload.dedupeKey,
    );

    if (already) continue;

    const claim = await createNotification({
      userId: input.recipient.userId,
      type: input.type,
      channel: kind,
      payload: input.payload,
      dedupeKey: input.payload.dedupeKey,
      sentAt: null,
    });

    if (!claim) continue;

    try {
      await channel.send(
        { email: input.recipient.email, telegramChatId: input.recipient.telegramChatId },
        message,
      );
      await markNotificationSent(claim.id, sentAt);
      sent += 1;
    } catch {
      await deleteNotification(claim.id);
    }
  }

  return sent;
}

export interface SurveyNotifyInput {
  cycleId: string;
  teamId: string;
}

/** Новый опрос — всем активным участникам команды с согласием. */
export async function notifySurveyNew(
  input: SurveyNotifyInput,
  options: NotifyOptions = {},
): Promise<number> {
  const dedupeKey = surveyNewDedupeKey(input.cycleId);
  const payload = buildSafePayload(dedupeKey, absoluteLink(NOTIFICATION_CONTENT.SURVEY_NEW.link), {
    cycleId: input.cycleId,
  });
  const recipients = await findCycleMemberContacts(input.teamId);

  let sent = 0;

  for (const recipient of recipients) {
    sent += await dispatchToRecipient({
      type: "SURVEY_NEW",
      recipient,
      payload,
      channels: options.channels,
    });
  }

  return sent;
}

/** Напоминание — только не отправившим анкету; не чаще раза за цикл. */
export async function notifySurveyReminder(
  cycleId: string,
  options: NotifyOptions = {},
): Promise<number> {
  const dedupeKey = surveyReminderDedupeKey(cycleId);
  const payload = buildSafePayload(
    dedupeKey,
    absoluteLink(NOTIFICATION_CONTENT.SURVEY_REMINDER.link),
    { cycleId },
  );
  const recipients = await findCyclePendingContacts(cycleId);

  let sent = 0;

  for (const recipient of recipients) {
    sent += await dispatchToRecipient({
      type: "SURVEY_REMINDER",
      recipient,
      payload,
      channels: options.channels,
    });
  }

  return sent;
}

export interface ColorChangedInput {
  cycleId: string;
  teamId: string;
  color: TrafficColorValue | null | undefined;
}

/** Смена цвета команды — руководителю, только жёлтый/красный, раз за цикл. */
export async function notifyColorChanged(
  input: ColorChangedInput,
  options: NotifyOptions = {},
): Promise<number> {
  if (!shouldNotifyColor(input.color)) return 0;

  const recipient = await findTeamLeaderContact(input.teamId);

  if (!recipient) return 0;

  const dedupeKey = colorChangedDedupeKey(input.cycleId);
  const payload = buildSafePayload(
    dedupeKey,
    absoluteLink(NOTIFICATION_CONTENT.COLOR_CHANGED.link),
    { cycleId: input.cycleId, color: input.color ?? undefined },
  );

  return dispatchToRecipient({
    type: "COLOR_CHANGED",
    recipient,
    payload,
    channels: options.channels,
  });
}

export interface HelpSignalNotifyInput {
  signalId: string;
  teamId: string;
}

/** Сигнал «нужна помощь» — руководителю команды; один раз на сигнал. */
export async function notifyHelpSignal(
  input: HelpSignalNotifyInput,
  options: NotifyOptions = {},
): Promise<number> {
  const recipient = await findTeamLeaderContact(input.teamId);

  if (!recipient) return 0;

  const dedupeKey = helpSignalDedupeKey(input.signalId);
  const payload = buildSafePayload(
    dedupeKey,
    absoluteLink(NOTIFICATION_CONTENT.HELP_SIGNAL.link),
    { signalId: input.signalId },
  );

  return dispatchToRecipient({
    type: "HELP_SIGNAL",
    recipient,
    payload,
    channels: options.channels,
  });
}

export interface NotificationSettingsView {
  emailEnabled: boolean;
  telegramEnabled: boolean;
  telegramLinked: boolean;
}

/** Настройки каналов: значения по умолчанию — email включён, telegram выключен. */
export async function getNotificationSettings(
  userId: string,
): Promise<NotificationSettingsView> {
  const pref = await getNotificationPreference(userId);

  return {
    emailEnabled: pref?.emailEnabled ?? true,
    telegramEnabled: pref?.telegramEnabled ?? false,
    telegramLinked: Boolean(pref?.telegramChatId),
  };
}

export interface SaveNotificationSettingsInput {
  emailEnabled: boolean;
  telegramEnabled: boolean;
}

export async function saveNotificationSettings(
  userId: string,
  input: SaveNotificationSettingsInput,
): Promise<NotificationSettingsView> {
  const pref = await upsertNotificationPreference(userId, {
    emailEnabled: input.emailEnabled,
    telegramEnabled: input.telegramEnabled,
  });

  return {
    emailEnabled: pref.emailEnabled,
    telegramEnabled: pref.telegramEnabled,
    telegramLinked: Boolean(pref.telegramChatId),
  };
}

/** Срок жизни одноразового кода привязки Telegram. */
export const TELEGRAM_LINK_TTL_MS = 15 * 60 * 1000;

export interface TelegramLinkStart {
  code: string;
  deepLink: string | null;
  expiresAt: Date;
}

/**
 * Одноразовый код привязки Telegram и deep-link бота.
 * Если `TELEGRAM_BOT_USERNAME` не задан, deep-link не формируется.
 */
export async function createTelegramLink(
  userId: string,
  now: Date = new Date(),
): Promise<TelegramLinkStart> {
  await upsertNotificationPreference(userId, {});

  const code = randomBytes(16).toString("hex");
  const expiresAt = new Date(now.getTime() + TELEGRAM_LINK_TTL_MS);

  await setTelegramLinkCode(userId, code, expiresAt);

  const username = getEnv().TELEGRAM_BOT_USERNAME;

  return {
    code,
    deepLink: username ? `https://t.me/${username}?start=${code}` : null,
    expiresAt,
  };
}

export type TelegramLinkFailure = "INVALID_CODE" | "EXPIRED";

export type TelegramLinkResult =
  | { linked: true }
  | { linked: false; reason: TelegramLinkFailure };

/**
 * Подтверждение привязки из webhook бота: код одноразовый и с TTL.
 * Успешная привязка включает Telegram-канал.
 */
export async function confirmTelegramLink(
  code: string,
  chatId: string,
  now: Date = new Date(),
): Promise<TelegramLinkResult> {
  const record = await findPreferenceByTelegramLinkCode(code);

  if (!record) return { linked: false, reason: "INVALID_CODE" };
  if (!record.expiresAt || record.expiresAt.getTime() < now.getTime()) {
    return { linked: false, reason: "EXPIRED" };
  }

  await setTelegramChatId(record.userId, chatId);
  await setTelegramLinkCode(record.userId, null, null);
  await upsertNotificationPreference(record.userId, { telegramEnabled: true });

  return { linked: true };
}

/** Отвязка Telegram: chatId и код очищаются, канал выключается. */
export async function unlinkTelegram(userId: string): Promise<void> {
  await setTelegramChatId(userId, null);
  await setTelegramLinkCode(userId, null, null);
  await upsertNotificationPreference(userId, { telegramEnabled: false });
}
