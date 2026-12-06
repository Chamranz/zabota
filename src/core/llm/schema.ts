import { z } from "zod";
import { DIRECTIONS } from "@/core/scoring/types";
import {
  EMPLOYEE_ADVICE_MAX,
  EMPLOYEE_ADVICE_MIN,
  LEADER_STEPS_COUNT,
  type LlmAdvice,
  type LlmLeaderStep,
} from "./types";

const directionSchema = z.enum(DIRECTIONS);

/** Схема ответа модели на советы сотруднику: 2–3 совета с направлением и практикой. */
export const employeeAdviceSchema = z.object({
  advice: z
    .array(
      z.object({
        direction: directionSchema,
        practiceId: z.string().trim().min(1),
        text: z.string().trim().min(1).max(600),
      }),
    )
    .min(EMPLOYEE_ADVICE_MIN)
    .max(EMPLOYEE_ADVICE_MAX),
});

/** Схема ответа модели на шаги руководителю: ровно три шага с направлением. */
export const leaderStepsSchema = z.object({
  steps: z
    .array(
      z.object({
        direction: directionSchema,
        text: z.string().trim().min(1).max(600),
      }),
    )
    .length(LEADER_STEPS_COUNT),
});

/**
 * Модель может обернуть JSON в markdown-ограждение или добавить пояснение.
 * Пытаемся достать объект: сначала из ```json, затем первый {...} в тексте.
 */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim();

  if (trimmed.length === 0) return undefined;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? trimmed).trim();

  const direct = tryParse(candidate);
  if (direct !== undefined) return direct;

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");

  if (start === -1 || end <= start) return undefined;

  return tryParse(candidate.slice(start, end + 1));
}

function tryParse(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

/** Разбор ответа модели на советы. null — если JSON невалиден или схема не сошлась. */
export function parseEmployeeAdvice(raw: string): LlmAdvice[] | null {
  const json = extractJson(raw);

  if (json === undefined) return null;

  const parsed = employeeAdviceSchema.safeParse(json);

  return parsed.success ? parsed.data.advice : null;
}

/** Разбор ответа модели на шаги руководителю. null — если JSON невалиден. */
export function parseLeaderSteps(raw: string): LlmLeaderStep[] | null {
  const json = extractJson(raw);

  if (json === undefined) return null;

  const parsed = leaderStepsSchema.safeParse(json);

  return parsed.success ? parsed.data.steps : null;
}
