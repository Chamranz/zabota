import type { AxisScore } from "./scoring";
import type { InstrumentAxis, InstrumentVisibility } from "./types";

/**
 * Представления тестов для UI. Чистые функции и DTO без I/O.
 * Собираются только из обезличенных полей: ключи осей, баллы, подписи.
 */

export type InstrumentAttemptStatusValue = "IN_PROGRESS" | "COMPLETED";

/** Строка каталога: метаданные методики плюс состояние текущего пользователя. */
export interface InstrumentCatalogItem {
  key: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  visibility: InstrumentVisibility;
  leaderOnly: boolean;
  recurring: boolean;
  recurringMonths: number | null;
  axisCount: number;
  status: "NOT_STARTED" | InstrumentAttemptStatusValue;
  attemptId: string | null;
  sharedWithLeader: boolean;
}

export interface InstrumentAttemptQuestion {
  id: string;
  text: string;
  axis: string;
}

/** Состояние прохождения: вопросы, ответы, прогресс и позиция. */
export interface InstrumentAttemptState {
  attemptId: string;
  instrumentKey: string;
  title: string;
  status: InstrumentAttemptStatusValue;
  leaderOnly: boolean;
  questions: InstrumentAttemptQuestion[];
  answers: { questionId: string; value: number }[];
  currentIndex: number;
  progress: { answered: number; total: number; complete: boolean };
}

export interface InstrumentAxisResult {
  axis: string;
  label: string;
  rawScore: number;
  normalized: number;
  bandLabel: string | null;
  interpretation: string | null;
  needsReview: boolean;
}

export interface InstrumentAdviceView {
  axis: string;
  axisLabel: string;
  text: string;
}

export interface InstrumentResultView {
  attemptId: string;
  instrumentKey: string;
  title: string;
  completedAt: string | null;
  axes: InstrumentAxisResult[];
  advice: InstrumentAdviceView[];
  shareable: boolean;
  sharedWithLeader: boolean;
}

/** Индекс первого неотвеченного вопроса; если все отвечены — последний. */
export function nextQuestionIndex(
  questionIds: readonly string[],
  answered: ReadonlySet<string>,
): number {
  if (questionIds.length === 0) return 0;

  const index = questionIds.findIndex((id) => !answered.has(id));

  return index === -1 ? questionIds.length - 1 : index;
}

/** Прогресс по числу отвеченных вопросов. */
export function buildProgress(
  total: number,
  answered: number,
): { answered: number; total: number; complete: boolean } {
  return { answered, total, complete: total > 0 && answered >= total };
}

/** Результаты по осям: подписи осей, баллы, бэнд и текст интерпретации. */
export function buildAxisResults(
  scores: readonly AxisScore[],
  axes: readonly InstrumentAxis[],
  needsReview: boolean,
): InstrumentAxisResult[] {
  const labelByKey = new Map(axes.map((axis) => [axis.key, axis.label]));

  return scores.map((score) => ({
    axis: score.axis,
    label: labelByKey.get(score.axis) ?? score.axis,
    rawScore: score.rawScore,
    normalized: score.normalized,
    bandLabel: score.band?.label ?? null,
    interpretation: score.band?.text ?? null,
    needsReview,
  }));
}
