"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "../auth/current-user";
import type {
  CompleteInstrumentAttemptActionState,
  SaveInstrumentAnswerActionResult,
  SetAccountSharingActionState,
  SetInstrumentShareActionState,
} from "./action-state";
import {
  completeInstrumentAttempt,
  saveInstrumentAnswer,
  setAccountSharing,
  setInstrumentShare,
} from "./service";

const saveAnswerSchema = z.object({
  attemptId: z.string().min(1),
  questionId: z.string().min(1),
  value: z.coerce.number().int().min(1).max(5),
});

const completeSchema = z.object({
  attemptId: z.string().min(1),
  instrumentKey: z.string().min(1),
});

const shareSchema = z.object({
  instrumentKey: z.string().min(1),
  sharedWithLeader: z.boolean(),
});

/** Автосохранение ответа теста. Сервис проверяет владельца и статус попытки. */
export async function saveInstrumentAnswerAction(input: {
  attemptId: string;
  questionId: string;
  value: number;
}): Promise<SaveInstrumentAnswerActionResult> {
  const parsed = saveAnswerSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Недопустимый ответ" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await saveInstrumentAnswer(user.id, parsed.data);

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  return { ok: true, error: null };
}

/** Завершение теста: сервер считает баллы и сохраняет результат. */
export async function completeInstrumentAttemptAction(
  _prevState: CompleteInstrumentAttemptActionState,
  formData: FormData,
): Promise<CompleteInstrumentAttemptActionState> {
  const parsed = completeSchema.safeParse({
    attemptId: formData.get("attemptId"),
    instrumentKey: formData.get("instrumentKey"),
  });

  if (!parsed.success) {
    return { error: "Не удалось завершить тест" };
  }

  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Ftests");
  }

  const result = await completeInstrumentAttempt(user.id, parsed.data.attemptId);

  if (!result.ok) {
    return { error: result.message };
  }

  revalidatePath("/tests");
  revalidatePath(`/tests/${parsed.data.instrumentKey}`);

  redirect(`/tests/${parsed.data.instrumentKey}/result`);
}

/** Переключатель «показать руководителю». Доступен только для SELF_OR_SHARED. */
export async function setInstrumentShareAction(input: {
  instrumentKey: string;
  sharedWithLeader: boolean;
}): Promise<SetInstrumentShareActionState> {
  const parsed = shareSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Некорректные данные" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await setInstrumentShare(
    user.id,
    parsed.data.instrumentKey,
    parsed.data.sharedWithLeader,
  );

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath(`/tests/${parsed.data.instrumentKey}/result`);
  revalidatePath("/tests");

  return { ok: true, error: null };
}

const accountShareSchema = z.object({
  sharedWithLeader: z.boolean(),
});

/**
 * Bulk-переключатель «открыть профиль руководителю». Открывает/закрывает сразу
 * все методики с видимостью SELF_OR_SHARED. Права и согласие проверяет сервис.
 */
export async function setAccountSharingAction(input: {
  sharedWithLeader: boolean;
}): Promise<SetAccountSharingActionState> {
  const parsed = accountShareSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Некорректные данные" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await setAccountSharing(user.id, parsed.data.sharedWithLeader);

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath("/profile");
  revalidatePath("/tests");

  return {
    ok: true,
    error: null,
    shared: result.data.shared,
    total: result.data.total,
    hasCompleted: result.data.hasCompleted,
  };
}
