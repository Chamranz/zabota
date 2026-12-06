import {
  COLOR_LABELS,
  DIRECTION_LABELS,
  INTERPRETATION_FALLBACK,
} from "@/content/result";
import { personalColor } from "@/core/scoring/scoring";
import { DIRECTIONS, type Direction, type DirectionScore } from "@/core/scoring/types";
import type {
  BuildPersonalResultInput,
  InterpretationRecord,
  PersonalResultView,
  PracticeRecord,
  ResultAdviceView,
  ResultDirectionView,
  ResultRecommendationView,
} from "./types";

/** Видимые направления: у руководителя нет блока «Я и руководитель». */
function visibleDirections(isLeaderSelf: boolean): readonly Direction[] {
  return isLeaderSelf ? ["TASKS", "TEAM"] : DIRECTIONS;
}

/**
 * Интерпретация по направлению и баллу. Диапазон включительный:
 * 2.49 относится к нижнему, 2.5 — к среднему, 3.49 — к среднему, 3.5 — к верхнему.
 */
export function selectInterpretation(
  direction: Direction,
  score: number,
  interpretations: readonly InterpretationRecord[],
): InterpretationRecord | null {
  return (
    interpretations.find(
      (item) =>
        item.direction === direction &&
        score >= item.minScore &&
        score <= item.maxScore,
    ) ?? null
  );
}

/**
 * Подбор 2–3 советов из библиотеки практик.
 *
 * - только активные практики;
 * - сначала самое слабое направление, затем следующие;
 * - без дублей;
 * - за один проход берётся не больше одной практики на направление,
 *   поэтому советы не кучкуются в одном блоке.
 */
export function selectAdvice(
  practices: readonly PracticeRecord[],
  orderedDirections: readonly Direction[],
  limit = 3,
): PracticeRecord[] {
  const target = Math.max(0, limit);
  const directions = Array.from(new Set(orderedDirections));
  const active = practices.filter((practice) => practice.isActive);
  const byDirection = new Map<Direction, PracticeRecord[]>();

  for (const practice of active) {
    const list = byDirection.get(practice.direction);
    if (list) {
      list.push(practice);
    } else {
      byDirection.set(practice.direction, [practice]);
    }
  }

  const picked: PracticeRecord[] = [];
  const used = new Set<string>();

  for (let round = 0; round < target && picked.length < target; round += 1) {
    for (const direction of directions) {
      if (picked.length >= target) break;

      const next = (byDirection.get(direction) ?? []).find(
        (practice) => !used.has(practice.id),
      );

      if (next) {
        used.add(next.id);
        picked.push(next);
      }
    }
  }

  return picked;
}

function directionOrder(direction: Direction): number {
  return DIRECTIONS.indexOf(direction);
}

/** DTO личного результата. Баллы не пересчитываются — берутся из Score. */
export function buildPersonalResultView(
  input: BuildPersonalResultInput,
): PersonalResultView | null {
  const personal = personalColor([...input.scores]);

  if (!personal) return null;

  const visible = visibleDirections(input.isLeaderSelf);
  const scoreByDirection = new Map(
    input.scores.map((score) => [score.direction, score]),
  );

  const directions: ResultDirectionView[] = visible.flatMap((direction) => {
    const score = scoreByDirection.get(direction);

    if (!score) return [];

    const interpretation = selectInterpretation(
      direction,
      score.rawScore,
      input.interpretations,
    );

    return [
      {
        direction,
        directionLabel: DIRECTION_LABELS[direction],
        rawScore: score.rawScore,
        normalized: score.normalized,
        color: score.color,
        colorLabel: COLOR_LABELS[score.color],
        interpretation: interpretation?.text ?? INTERPRETATION_FALLBACK,
      },
    ];
  });

  const orderedDirections = [...directions]
    .sort((left, right) => {
      if (left.rawScore !== right.rawScore) return left.rawScore - right.rawScore;
      return directionOrder(left.direction) - directionOrder(right.direction);
    })
    .map((item) => item.direction);

  const advice: ResultAdviceView[] = selectAdvice(
    input.practices,
    orderedDirections,
    input.adviceLimit ?? 3,
  ).map((practice) => ({
    practiceId: practice.id,
    direction: practice.direction,
    directionLabel: DIRECTION_LABELS[practice.direction],
    title: practice.title,
    summary: practice.summary,
  }));

  const recommendations: ResultRecommendationView[] = (input.recommendations ?? []).map(
    (item) => ({
      id: item.id,
      direction: item.direction,
      directionLabel: DIRECTION_LABELS[item.direction],
      text: item.text,
      feedback: item.feedback,
    }),
  );

  const helpRequired = personal.color === "RED";

  return {
    personalColor: personal.color,
    personalColorLabel: COLOR_LABELS[personal.color],
    personalRawScore: personal.rawScore,
    submittedAt: input.submittedAt,
    cycleStartsAt: input.cycleStartsAt,
    isLeaderSelf: input.isLeaderSelf,
    directions,
    recommendations,
    advice,
    helpRequired,
    helpContacts: helpRequired ? [...input.helpContacts] : [],
  };
}

/** Удобно для тестов и сервиса: баллы уже пришли из БД. */
export function toDirectionScores(
  scores: readonly {
    direction: Direction;
    rawScore: number;
    normalized: number;
    color: DirectionScore["color"];
    answersCount: number;
  }[],
): DirectionScore[] {
  return scores.map((score) => ({
    direction: score.direction,
    rawScore: score.rawScore,
    normalized: score.normalized,
    color: score.color,
    answersCount: score.answersCount,
  }));
}
