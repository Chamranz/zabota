import { selectAdvice } from "@/core/result/result";
import type { PracticeRecord } from "@/core/result/types";
import type { Direction } from "@/core/scoring/types";
import { LEADER_STEPS_COUNT, type LlmAdvice, type LlmLeaderStep } from "./types";

/**
 * Фолбэк, если модель недоступна, вернула ошибку или невалидный ответ.
 * Переиспользует уже проверенный подбор практик: слабое направление первым,
 * без дублей, только активные практики. Пользователь не должен видеть ошибку LLM.
 */
export function buildFallbackAdvice(
  practices: readonly PracticeRecord[],
  orderedDirections: readonly Direction[],
  limit = 3,
): LlmAdvice[] {
  return selectAdvice(practices, orderedDirections, limit).map((practice) => ({
    direction: practice.direction,
    practiceId: practice.id,
    text: practice.summary,
  }));
}

/** Фолбэк шагов руководителю из библиотеки практик. */
export function buildFallbackLeaderSteps(
  practices: readonly PracticeRecord[],
  orderedDirections: readonly Direction[],
  limit = LEADER_STEPS_COUNT,
): LlmLeaderStep[] {
  return selectAdvice(practices, orderedDirections, limit).map((practice) => ({
    direction: practice.direction,
    text: practice.summary,
  }));
}
