"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "../auth/current-user";
import { setLeaderStepFeedback, toggleLeaderStepDone } from "./service";

const toggleSchema = z.object({
  stepId: z.string().min(1),
});

const feedbackSchema = z.object({
  stepId: z.string().min(1),
  feedback: z.enum(["USEFUL", "NOT_USEFUL"]).nullable(),
});

export interface LeaderStepActionState {
  ok: boolean;
  error: string | null;
}

/**
 * Отметка «сделал». Сервис проверяет, что шаг принадлежит циклу команды
 * текущего руководителя: отметить чужой шаг нельзя.
 */
export async function toggleLeaderStepDoneAction(input: {
  stepId: string;
}): Promise<LeaderStepActionState> {
  const parsed = toggleSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Некорректный шаг" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await toggleLeaderStepDone(user.id, parsed.data.stepId);

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath("/leader");

  return { ok: true, error: null };
}

/** Оценка «полезно / не очень» для шага; null снимает оценку. */
export async function setLeaderStepFeedbackAction(input: {
  stepId: string;
  feedback: string | null;
}): Promise<LeaderStepActionState> {
  const parsed = feedbackSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Некорректная оценка" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await setLeaderStepFeedback(user.id, parsed.data.stepId, parsed.data.feedback);

  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  revalidatePath("/leader");

  return { ok: true, error: null };
}
