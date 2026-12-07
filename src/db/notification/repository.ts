import {
  Prisma,
  type NotificationChannel,
  type NotificationType,
  type PrismaClient,
} from "@prisma/client";
import { prisma } from "@/db/prisma";

/**
 * Чтение и запись уведомлений и настроек каналов.
 *
 * Персональных данных здесь нет: репозиторий работает по `userId`, хранит
 * безопасный payload и настройки каналов. Адреса почты и получатели читаются
 * отдельно (`recipients.ts`), чтобы приватность не размывалась.
 */
export type NotificationDb = Pick<PrismaClient, "notification" | "notificationPreference">;

const preferenceSelect = {
  emailEnabled: true,
  telegramEnabled: true,
  telegramChatId: true,
  telegramLinkCode: true,
  telegramLinkCodeExpiresAt: true,
} as const;

export interface PreferenceRecord {
  emailEnabled: boolean;
  telegramEnabled: boolean;
  telegramChatId: string | null;
  telegramLinkCode: string | null;
  telegramLinkCodeExpiresAt: Date | null;
}

export async function getNotificationPreference(
  userId: string,
  db: NotificationDb = prisma,
): Promise<PreferenceRecord | null> {
  return db.notificationPreference.findUnique({ where: { userId }, select: preferenceSelect });
}

export interface PreferenceWriteInput {
  emailEnabled?: boolean;
  telegramEnabled?: boolean;
}

export async function upsertNotificationPreference(
  userId: string,
  data: PreferenceWriteInput,
  db: NotificationDb = prisma,
): Promise<PreferenceRecord> {
  return db.notificationPreference.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
    select: preferenceSelect,
  });
}

export interface NotificationWriteInput {
  userId: string;
  type: NotificationType;
  channel: NotificationChannel;
  payload: Prisma.InputJsonValue;
  dedupeKey: string | null;
  /** `null` — «заявка» до успешной отправки; иначе момент отправки. */
  sentAt: Date | null;
}

/**
 * Запись уведомления. Возвращает `null`, если такое уведомление уже есть
 * (сработал уникальный индекс по `userId + type + dedupeKey`) — это защита
 * от гонок при параллельных триггерах.
 */
export async function createNotification(
  input: NotificationWriteInput,
  db: NotificationDb = prisma,
): Promise<{ id: string } | null> {
  try {
    return await db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        channel: input.channel,
        payload: input.payload,
        dedupeKey: input.dedupeKey,
        sentAt: input.sentAt,
      },
      select: { id: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return null;
    }
    throw error;
  }
}

/** Отметка фактической отправки после успешного вызова канала. */
export async function markNotificationSent(
  id: string,
  sentAt: Date,
  db: NotificationDb = prisma,
): Promise<void> {
  await db.notification.update({ where: { id }, data: { sentAt } });
}

/** Снятие «заявки» при сбое канала, чтобы уведомление можно было повторить. */
export async function deleteNotification(id: string, db: NotificationDb = prisma): Promise<void> {
  await db.notification.delete({ where: { id } });
}

/** Проверка дедупликации по каналу: один триггер — одно уведомление в канале. */
export async function existsNotification(
  userId: string,
  type: NotificationType,
  channel: NotificationChannel,
  dedupeKey: string,
  db: NotificationDb = prisma,
): Promise<boolean> {
  const found = await db.notification.findFirst({
    where: { userId, type, channel, dedupeKey },
    select: { id: true },
  });

  return Boolean(found);
}

/** Привязка Telegram: сохранение или очистка chatId. */
export async function setTelegramChatId(
  userId: string,
  chatId: string | null,
  db: NotificationDb = prisma,
): Promise<void> {
  await db.notificationPreference.updateMany({
    where: { userId },
    data: { telegramChatId: chatId },
  });
}

/** Одноразовый код привязки Telegram и срок его жизни. */
export async function setTelegramLinkCode(
  userId: string,
  code: string | null,
  expiresAt: Date | null,
  db: NotificationDb = prisma,
): Promise<void> {
  await db.notificationPreference.updateMany({
    where: { userId },
    data: { telegramLinkCode: code, telegramLinkCodeExpiresAt: expiresAt },
  });
}

export interface TelegramLinkRecord {
  userId: string;
  expiresAt: Date | null;
}

export async function findPreferenceByTelegramLinkCode(
  code: string,
  db: NotificationDb = prisma,
): Promise<TelegramLinkRecord | null> {
  const record = await db.notificationPreference.findUnique({
    where: { telegramLinkCode: code },
    select: { userId: true, telegramLinkCodeExpiresAt: true },
  });

  if (!record) return null;

  return { userId: record.userId, expiresAt: record.telegramLinkCodeExpiresAt };
}

/** Поиск владельца настройки по chatId — для отвязки в webhook. */
export async function findPreferenceByChatId(
  chatId: string,
  db: NotificationDb = prisma,
): Promise<{ userId: string } | null> {
  return db.notificationPreference.findFirst({
    where: { telegramChatId: chatId },
    select: { userId: true },
  });
}
