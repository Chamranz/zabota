import type { Direction, DirectionScore, TrafficColor } from "@/core/scoring/types";

/** Строка интерпретации из библиотеки: диапазон баллов включительно. */
export interface InterpretationRecord {
  id: string;
  direction: Direction;
  version: string;
  minScore: number;
  maxScore: number;
  text: string;
}

/** Активная практика из библиотеки советов. */
export interface PracticeRecord {
  id: string;
  key: string;
  direction: Direction;
  title: string;
  summary: string;
  isActive: boolean;
}

/** Контакт помощи для красной зоны. */
export interface HelpContact {
  name: string;
  phone: string;
  description: string;
  sourceUrl: string;
  checkedAt: string;
  needsVerification: boolean;
}

export interface ResultDirectionView {
  direction: Direction;
  directionLabel: string;
  rawScore: number;
  normalized: number;
  color: TrafficColor;
  colorLabel: string;
  interpretation: string;
}

export interface ResultAdviceView {
  practiceId: string;
  direction: Direction;
  directionLabel: string;
  title: string;
  summary: string;
}

/** Оценка совета сотрудником: «Полезно / Не очень». */
export type RecommendationFeedback = "USEFUL" | "NOT_USEFUL";

/** Сохранённый совет LLM для показа с кнопками оценки. Без ПДн. */
export interface ResultRecommendationView {
  id: string;
  direction: Direction;
  directionLabel: string;
  text: string;
  feedback: RecommendationFeedback | null;
}

/** Совет LLM, пришедший из сервиса для сборки DTO. */
export interface RecommendationInput {
  id: string;
  direction: Direction;
  text: string;
  feedback: RecommendationFeedback | null;
}

/**
 * DTO личного результата. Здесь только то, что нужно экрану:
 * без userId, membershipId, псевдонима, почты и ответов.
 */
export interface PersonalResultView {
  personalColor: TrafficColor;
  personalColorLabel: string;
  personalRawScore: number;
  submittedAt: Date;
  cycleStartsAt: Date;
  isLeaderSelf: boolean;
  directions: ResultDirectionView[];
  /** Сохранённые советы LLM; если пусто — показываем advice из практик. */
  recommendations: ResultRecommendationView[];
  advice: ResultAdviceView[];
  helpRequired: boolean;
  helpContacts: HelpContact[];
}

export type PersonalResult =
  | { status: "NO_RESULT" }
  | { status: "RESULT"; view: PersonalResultView };

/** Баллы одного направления, уже посчитанные сервером при отправке. */
export interface SubmittedScore {
  direction: Direction;
  rawScore: number;
  normalized: number;
  color: TrafficColor;
  answersCount: number;
}

/** Собранные данные для домена результата. */
export interface BuildPersonalResultInput {
  scores: readonly DirectionScore[];
  isLeaderSelf: boolean;
  submittedAt: Date;
  cycleStartsAt: Date;
  interpretations: readonly InterpretationRecord[];
  practices: readonly PracticeRecord[];
  recommendations?: readonly RecommendationInput[];
  helpContacts: readonly HelpContact[];
  adviceLimit?: number;
}
