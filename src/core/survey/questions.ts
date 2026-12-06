import type { Direction } from "@/core/scoring/types";
import type { SurveyQuestionView } from "./types";

/** Блок «Я и руководитель» не показываем самому руководителю. */
export const LEADER_SELF_EXCLUDED_DIRECTION: Direction = "LEADER";

/**
 * Вопросы для конкретного submission.
 * Руководитель проходит только «Я и задачи» и «Я и команда» — 8 вопросов.
 * Сотрудник — все 12. Порядок всегда по sortOrder, вход не мутируем.
 */
export function questionsForSubmission(
  questions: readonly SurveyQuestionView[],
  isLeaderSelf: boolean,
): SurveyQuestionView[] {
  const relevant = isLeaderSelf
    ? questions.filter((question) => question.direction !== LEADER_SELF_EXCLUDED_DIRECTION)
    : [...questions];

  return relevant.sort((left, right) => left.sortOrder - right.sortOrder);
}

export function isQuestionAllowed(
  question: Pick<SurveyQuestionView, "direction">,
  isLeaderSelf: boolean,
): boolean {
  return !(isLeaderSelf && question.direction === LEADER_SELF_EXCLUDED_DIRECTION);
}
