"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isHelpReasonKey } from "@/core/help-signal/types";
import { getCurrentUser } from "../auth/current-user";
import { acknowledgeHelpSignal, sendHelpSignal } from "./service";

const sendSchema = z.object({
  withName: z.boolean(),
  reason: z.string().min(1).max(40),
  displayName: z.string().max(200).optional().nullable(),
});

const acknowledgeSchema = z.object({
  signalId: z.string().min(1),
});

export interface HelpSignalActionState {
  ok: boolean;
  error: string | null;
}

/**
 * Отправка сигнала «нужна помощь». Сервис проверяет роль, согласие, псевдоним
 * и идемпотентность: повторная отправка обновляет сигнал, а не создаёт дубль.
 */
export async function sendHelpSignalAction(input: {
  withName: boolean;
  reason: string;
  displayName?: string | null;
}): Promise<HelpSignalActionState> {
  const parsed = sendSchema.safeParse(input);

  if (!parsed.success || !isHelpReasonKey(parsed.data.reason)) {
    return { ok: false, error: "Проверь повод и имя" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await sendHelpSignal(user.id, {
    withName: parsed.data.withName,
    reason: parsed.data.reason,
    displayName: parsed.data.displayName ?? null,
  });

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath("/help");
  revalidatePath("/leader");

  return { ok: true, error: null };
}

/**
 * Отметка «принял к работе». Сервис проверяет, что сигнал принадлежит команде
 * текущего руководителя: чужой сигнал подтвердить нельзя.
 */
export async function acknowledgeHelpSignalAction(input: {
  signalId: string;
}): Promise<HelpSignalActionState> {
  const parsed = acknowledgeSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Некорректный сигнал" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await acknowledgeHelpSignal(user.id, parsed.data.signalId);

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath("/leader");

  return { ok: true, error: null };
}
