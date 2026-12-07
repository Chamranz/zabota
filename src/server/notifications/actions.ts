"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "../auth/current-user";
import type {
  NotificationSettingsActionState,
  TelegramLinkActionState,
} from "./action-state";
import {
  createTelegramLink,
  getNotificationSettings,
  saveNotificationSettings,
  unlinkTelegram,
} from "./service";

/** Сохранение настроек каналов. Значения — чекбоксы: "on" или отсутствие. */
export async function saveNotificationSettingsAction(
  _prevState: NotificationSettingsActionState,
  formData: FormData,
): Promise<NotificationSettingsActionState> {
  const user = await getCurrentUser();

  if (!user) {
    return { error: "Сначала войди в аккаунт", success: null };
  }

  const emailEnabled = formData.get("emailEnabled") === "on";
  const telegramEnabled = formData.get("telegramEnabled") === "on";

  try {
    await saveNotificationSettings(user.id, { emailEnabled, telegramEnabled });
  } catch {
    return { error: "Не удалось сохранить настройки. Попробуй ещё раз.", success: null };
  }

  revalidatePath("/profile");

  return { error: null, success: "Настройки сохранены" };
}

/** Создание одноразовой ссылки привязки Telegram. */
export async function requestTelegramLinkAction(): Promise<TelegramLinkActionState> {
  const user = await getCurrentUser();

  if (!user) {
    return { error: "Сначала войди в аккаунт", deepLink: null, linked: false };
  }

  const settings = await getNotificationSettings(user.id);

  try {
    const link = await createTelegramLink(user.id);

    if (!link.deepLink) {
      return { error: "Telegram-бот не настроен", deepLink: null, linked: settings.telegramLinked };
    }

    return { error: null, deepLink: link.deepLink, linked: settings.telegramLinked };
  } catch {
    return {
      error: "Не удалось создать ссылку. Попробуй ещё раз.",
      deepLink: null,
      linked: settings.telegramLinked,
    };
  }
}

/** Отвязка Telegram: канал выключается. */
export async function unlinkTelegramAction(): Promise<TelegramLinkActionState> {
  const user = await getCurrentUser();

  if (!user) {
    return { error: "Сначала войди в аккаунт", deepLink: null, linked: false };
  }

  try {
    await unlinkTelegram(user.id);
  } catch {
    return { error: "Не удалось отвязать Telegram.", deepLink: null, linked: false };
  }

  revalidatePath("/profile");

  return { error: null, deepLink: null, linked: false };
}
