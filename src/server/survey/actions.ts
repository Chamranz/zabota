"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { can } from "@/core/access/policy";
import { getActorContext } from "../auth/actor";
import { getCurrentUser } from "../auth/current-user";
import { getConsentState } from "../consent/service";
import type {
  AnswerActionResult,
  StartCycleActionState,
  SubmitSurveyActionState,
} from "./action-state";
import { restartCycle, saveAnswer, startCycle, submitSurvey } from "./service";

const startCycleSchema = z.object({
  confirm: z.literal("1"),
});

const saveAnswerSchema = z.object({
  cycleId: z.string().min(1),
  questionId: z.string().min(1),
  value: z.coerce.number().int().min(1).max(5),
});

const submitSurveySchema = z.object({
  cycleId: z.string().min(1),
});

function startCycleError(message: string): StartCycleActionState {
  return { error: message, success: null, cycleId: null };
}

function submitError(message: string): SubmitSurveyActionState {
  return { error: message };
}

async function requireLeader(userId: string): Promise<boolean> {
  const actor = await getActorContext(userId);

  if (!actor) return false;

  return can(actor, "create:cycle", { teamId: actor.teamId ?? undefined });
}

async function hasActiveConsent(userId: string): Promise<boolean> {
  const state = await getConsentState(userId);
  return state.access.allowed;
}

export async function startCycleAction(
  _prevState: StartCycleActionState,
  formData: FormData,
): Promise<StartCycleActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  if (!(await requireLeader(user.id))) {
    return startCycleError("Запустить опрос может только руководитель команды");
  }

  const parsed = startCycleSchema.safeParse({ confirm: formData.get("confirm") });

  if (!parsed.success) {
    return startCycleError("Подтверди запуск опроса");
  }

  const result = await startCycle(user.id);

  if (!result.ok) {
    return startCycleError(result.message);
  }

  revalidatePath("/team");
  revalidatePath("/survey");

  return {
    error: null,
    success: result.data.created
      ? "Опрос запущен. Окно — 3 рабочих дня."
      : "Опрос уже идёт: показываем текущий цикл.",
    cycleId: result.data.cycleId,
  };
}

export async function restartCycleAction(
  _prevState: StartCycleActionState,
  formData: FormData,
): Promise<StartCycleActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  if (!(await requireLeader(user.id))) {
    return startCycleError("Перезапустить опрос может только руководитель команды");
  }

  const parsed = startCycleSchema.safeParse({ confirm: formData.get("confirm") });

  if (!parsed.success) {
    return startCycleError("Подтверди перезапуск опроса");
  }

  const result = await restartCycle(user.id);

  if (!result.ok) {
    return startCycleError(result.message);
  }

  revalidatePath("/team");
  revalidatePath("/survey");

  return {
    error: null,
    success: "Новый опрос запущен. Окно — 3 рабочих дня.",
    cycleId: result.data.cycleId,
  };
}

export async function saveAnswerAction(input: {
  cycleId: string;
  questionId: string;
  value: number;
}): Promise<AnswerActionResult> {
  const parsed = saveAnswerSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Ответ должен быть от 1 до 5", progress: null };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: "Сессия истекла. Войди заново.", progress: null };
  }

  if (!(await hasActiveConsent(user.id))) {
    return { ok: false, error: "Без активного согласия опрос недоступен", progress: null };
  }

  const result = await saveAnswer(user.id, parsed.data);

  if (!result.ok) {
    return { ok: false, error: result.message, progress: null };
  }

  return { ok: true, error: null, progress: result.data.progress };
}

export async function submitSurveyAction(
  _prevState: SubmitSurveyActionState,
  formData: FormData,
): Promise<SubmitSurveyActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fsurvey");
  }

  const parsed = submitSurveySchema.safeParse({ cycleId: formData.get("cycleId") });

  if (!parsed.success) {
    return submitError("Не удалось определить опрос");
  }

  if (!(await hasActiveConsent(user.id))) {
    return submitError("Без активного согласия опрос недоступен");
  }

  const result = await submitSurvey(user.id, { cycleId: parsed.data.cycleId });

  if (!result.ok) {
    return submitError(result.message);
  }

  revalidatePath("/survey");
  revalidatePath(`/survey/${parsed.data.cycleId}`);
  revalidatePath("/team");
  revalidatePath("/result");

  redirect(`/survey/${parsed.data.cycleId}?submitted=1`);
}
