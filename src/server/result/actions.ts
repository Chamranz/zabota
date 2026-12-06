"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { setAdviceFeedback } from "@/server/llm/service";
import { getCurrentUser } from "../auth/current-user";

const feedbackSchema = z.object({
  recommendationId: z.string().min(1),
  feedback: z.enum(["USEFUL", "NOT_USEFUL"]),
});

export interface RecommendationFeedbackActionState {
  ok: boolean;
  error: string | null;
}

/**
 * Оценка «Полезно / Не очень». Сервис проверяет, что рекомендация принадлежит
 * анкете текущего пользователя: чужую оценку поставить нельзя.
 */
export async function setRecommendationFeedbackAction(input: {
  recommendationId: string;
  feedback: string;
}): Promise<RecommendationFeedbackActionState> {
  const parsed = feedbackSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Некорректная оценка" };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново." };
  }

  const result = await setAdviceFeedback(user.id, parsed.data);

  if (!result.ok) {
    return { ok: false, error: "Не удалось сохранить оценку" };
  }

  revalidatePath("/result");

  return { ok: true, error: null };
}
