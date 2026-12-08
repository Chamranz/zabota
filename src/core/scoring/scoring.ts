import { DEFAULT_SCORING_CONFIG, PERSONAL_COLOR_DIRECTIONS, type ScoringConfig } from "./config";
import {
  DIRECTIONS,
  type AnswerInput,
  type Direction,
  type DirectionScore,
  type PersonalColor,
  type SubmissionScores,
  type TeamAggregate,
  type TeamDirectionScore,
  type TrafficColor,
} from "./types";

function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function assertValidValue(value: number, config: ScoringConfig): void {
  if (!Number.isFinite(value) || value < config.scaleMin || value > config.scaleMax) {
    throw new RangeError(
      `Ответ вне шкалы ${config.scaleMin}–${config.scaleMax}: ${String(value)}`,
    );
  }
}

/** Обратный вопрос переворачивает шкалу: 1 → 5. */
export function normalizeValue(
  value: number,
  reverseScored: boolean,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): number {
  assertValidValue(value, config);
  return reverseScored ? config.scaleMin + config.scaleMax - value : value;
}

export function normalizeToPercent(
  rawScore: number,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): number {
  const span = config.scaleMax - config.scaleMin;
  if (span <= 0) return 0;
  return roundTo(((rawScore - config.scaleMin) / span) * 100, 1);
}

export function colorForScore(
  rawScore: number,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): TrafficColor {
  if (rawScore >= config.greenMin) return "GREEN";
  if (rawScore >= config.yellowMin) return "YELLOW";
  return "RED";
}

/** Средний балл по направлению; null, если ответов по нему нет. */
export function scoreDirection(
  answers: AnswerInput[],
  direction: Direction,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): DirectionScore | null {
  const values = answers
    .filter((answer) => answer.direction === direction)
    .map((answer) => normalizeValue(answer.value, answer.reverseScored ?? false, config));

  if (values.length === 0) return null;

  const rawScore = roundTo(values.reduce((sum, value) => sum + value, 0) / values.length);

  return {
    direction,
    rawScore,
    normalized: normalizeToPercent(rawScore, config),
    color: colorForScore(rawScore, config),
    answersCount: values.length,
  };
}

/** Баллы по всем направлениям, где есть хотя бы один ответ. */
export function calculateScores(
  answers: AnswerInput[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): DirectionScore[] {
  return DIRECTIONS.flatMap((direction) => {
    const score = scoreDirection(answers, direction, config);
    return score ? [score] : [];
  });
}

/**
 * Личный цвет: только направления PERSONAL_COLOR_DIRECTIONS, взвешенные
 * по числу ответов. Блок «Я и руководитель» сюда не входит.
 */
export function personalColor(
  scores: DirectionScore[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): PersonalColor | null {
  const relevant = scores.filter((score) =>
    PERSONAL_COLOR_DIRECTIONS.includes(score.direction),
  );
  const answersCount = relevant.reduce((sum, score) => sum + score.answersCount, 0);

  if (answersCount === 0) return null;

  const weighted = relevant.reduce(
    (sum, score) => sum + score.rawScore * score.answersCount,
    0,
  );
  const rawScore = roundTo(weighted / answersCount);

  return {
    color: colorForScore(rawScore, config),
    rawScore,
    directions: relevant,
  };
}

/** Самое слабое направление среди переданных баллов. */
export function weakestDirection(scores: DirectionScore[]): Direction | null {
  if (scores.length === 0) return null;

  return scores.reduce((weakest, current) => {
    if (current.rawScore < weakest.rawScore) return current;
    if (current.rawScore > weakest.rawScore) return weakest;
    return DIRECTIONS.indexOf(current.direction) < DIRECTIONS.indexOf(weakest.direction)
      ? current
      : weakest;
  }).direction;
}

function weakestOf(directions: TeamDirectionScore[]): Direction {
  return directions.reduce((weakest, current) => {
    if (current.rawScore < weakest.rawScore) return current;
    if (current.rawScore > weakest.rawScore) return weakest;
    // При равенстве приоритет — порядок DIRECTIONS.
    return DIRECTIONS.indexOf(current.direction) < DIRECTIONS.indexOf(weakest.direction)
      ? current
      : weakest;
  }).direction;
}

/**
 * Агрегат команды. Руководитель исключается, при менее 2 ответивших
 * данные не показываем.
 */
export function aggregateTeam(
  submissions: SubmissionScores[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): TeamAggregate {
  const participants = submissions.filter((submission) => !submission.isLeaderSelf);
  const respondents = participants.length;

  if (respondents < config.minRespondents) {
    return { status: "INSUFFICIENT_DATA", respondents, required: config.minRespondents };
  }

  const directions = DIRECTIONS.flatMap((direction): TeamDirectionScore[] => {
    const values = participants.flatMap((submission) => {
      const score = submission.scores.find((item) => item.direction === direction);
      return score ? [score.rawScore] : [];
    });

    if (values.length === 0) return [];

    const rawScore = roundTo(values.reduce((sum, value) => sum + value, 0) / values.length);

    return [
      {
        direction,
        rawScore,
        color: colorForScore(rawScore, config),
        submissionsCount: values.length,
      },
    ];
  });

  if (directions.length === 0) {
    return { status: "INSUFFICIENT_DATA", respondents, required: config.minRespondents };
  }

  const teamRawScore = roundTo(
    directions.reduce((sum, direction) => sum + direction.rawScore, 0) / directions.length,
  );

  return {
    status: "OK",
    respondents,
    teamColor: colorForScore(teamRawScore, config),
    teamRawScore,
    weakestDirection: weakestOf(directions),
    directions,
  };
}
