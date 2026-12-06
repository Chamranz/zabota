import type { PracticeRecord } from "@/core/result/types";
import { DIRECTIONS, type Direction, type TrafficColor } from "@/core/scoring/types";
import type {
  EmployeeAdviceRequest,
  LeaderStepsRequest,
  LlmDirectionScore,
} from "./types";

/** Балл направления до преобразования в формат запроса. */
export interface LlmScoreSource {
  direction: Direction;
  rawScore: number;
  color: TrafficColor;
}

/**
 * Направления от самого слабого к самому сильному: модель должна в первую
 * очередь опираться на проблемную зону. При равных баллах — порядок DIRECTIONS.
 */
export function sortDirectionsWeakestFirst(
  scores: readonly LlmScoreSource[],
): LlmDirectionScore[] {
  return [...scores]
    .sort((left, right) => {
      if (left.rawScore !== right.rawScore) return left.rawScore - right.rawScore;
      return DIRECTIONS.indexOf(left.direction) - DIRECTIONS.indexOf(right.direction);
    })
    .map((score) => ({
      direction: score.direction,
      score: score.rawScore,
      color: score.color,
    }));
}

/** Id активных практик только по переданным направлениям. */
function practiceIdsFor(
  practices: readonly PracticeRecord[],
  directions: readonly Direction[],
): string[] {
  const allowed = new Set(directions);

  return practices
    .filter((practice) => practice.isActive && allowed.has(practice.direction))
    .map((practice) => practice.id);
}

/**
 * Запрос на советы сотруднику. Ничего, кроме whitelisted полей, сюда попасть
 * не может: на вход принимаются только цвет, баллы и практики.
 */
export function buildEmployeeAdviceRequest(input: {
  personalColor: TrafficColor;
  scores: readonly LlmScoreSource[];
  practices: readonly PracticeRecord[];
}): EmployeeAdviceRequest {
  const directions = sortDirectionsWeakestFirst(input.scores);

  return {
    personalColor: input.personalColor,
    directions,
    practiceIds: practiceIdsFor(
      input.practices,
      directions.map((item) => item.direction),
    ),
  };
}

/** Запрос на шаги руководителю: цвет и слабое направление команды. */
export function buildLeaderStepsRequest(input: {
  teamColor: TrafficColor;
  weakestDirection: Direction;
  scores: readonly LlmScoreSource[];
  practices: readonly PracticeRecord[];
}): LeaderStepsRequest {
  const directions = sortDirectionsWeakestFirst(input.scores);

  return {
    teamColor: input.teamColor,
    weakestDirection: input.weakestDirection,
    directions,
    practiceIds: practiceIdsFor(
      input.practices,
      directions.map((item) => item.direction),
    ),
  };
}
