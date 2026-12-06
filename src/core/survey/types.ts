import type { Direction } from "@/core/scoring/types";
import type { SurveyProgress } from "./progress";

export const SURVEY_FREQUENCIES = ["WEEK", "BIWEEK", "MONTH"] as const;

export type SurveyFrequencyValue = (typeof SURVEY_FREQUENCIES)[number];

export const CYCLE_STATUSES = ["DRAFT", "ACTIVE", "CLOSED"] as const;

export type CycleStatusValue = (typeof CYCLE_STATUSES)[number];

export const SUBMISSION_STATUSES = ["IN_PROGRESS", "SUBMITTED"] as const;

export type SubmissionStatusValue = (typeof SUBMISSION_STATUSES)[number];

/** Шкала ответов пульс-анкеты. */
export const ANSWER_SCALE_MIN = 1;
export const ANSWER_SCALE_MAX = 5;

export const ANSWER_SCALE_VALUES = [1, 2, 3, 4, 5] as const;

/** Вопрос в том виде, в котором он нужен экрану опроса. */
export interface SurveyQuestionView {
  id: string;
  direction: Direction;
  sortOrder: number;
  text: string;
  reverseScored: boolean;
}

export interface SurveyAnswerView {
  questionId: string;
  value: number;
}

/** Состояние прохождения опроса для одного участника. */
export interface SurveyState {
  cycleId: string;
  startsAt: Date;
  windowEndsAt: Date;
  isLeaderSelf: boolean;
  status: SubmissionStatusValue;
  submittedAt: Date | null;
  totalSeconds: number | null;
  questions: SurveyQuestionView[];
  answers: SurveyAnswerView[];
  progress: SurveyProgress;
  /** Индекс первого неотвеченного вопроса; null — все вопросы отвечены. */
  currentIndex: number | null;
  /** Открыто ли окно прямо сейчас; false — ответы и отправка запрещены. */
  windowOpen: boolean;
}

/** Сводка цикла для руководителя: только счётчики, без псевдонимов и личных данных. */
export interface LeaderCycleSummary {
  cycleId: string;
  startsAt: Date;
  windowEndsAt: Date;
  status: CycleStatusValue;
  totalSubmissions: number;
  submittedCount: number;
  inProgressCount: number;
}

export function isAnswerValue(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= ANSWER_SCALE_MIN &&
    value <= ANSWER_SCALE_MAX
  );
}
