import { describe, expect, it } from "vitest";
import { DEFAULT_SCORING_CONFIG } from "./config";
import {
  aggregateTeam,
  calculateScores,
  colorForScore,
  normalizeToPercent,
  normalizeValue,
  personalColor,
  scoreDirection,
} from "./scoring";
import type { AnswerInput, Direction, DirectionScore } from "./types";

const answers = (
  direction: Direction,
  values: number[],
  reverseScored = false,
): AnswerInput[] => values.map((value) => ({ direction, value, reverseScored }));

const score = (direction: Direction, rawScore: number, answersCount = 4): DirectionScore => ({
  direction,
  rawScore,
  normalized: normalizeToPercent(rawScore),
  color: colorForScore(rawScore),
  answersCount,
});

describe("colorForScore", () => {
  it("ставит зелёный от 3.5 включительно", () => {
    expect(colorForScore(5)).toBe("GREEN");
    expect(colorForScore(3.5)).toBe("GREEN");
  });

  it("ставит жёлтый на отрезке 2.5–3.49", () => {
    expect(colorForScore(3.49)).toBe("YELLOW");
    expect(colorForScore(2.5)).toBe("YELLOW");
  });

  it("ставит красный ниже 2.5", () => {
    expect(colorForScore(2.49)).toBe("RED");
    expect(colorForScore(1)).toBe("RED");
  });
});

describe("normalizeValue", () => {
  it("переворачивает обратный вопрос", () => {
    expect(normalizeValue(1, true)).toBe(5);
    expect(normalizeValue(5, true)).toBe(1);
    expect(normalizeValue(3, true)).toBe(3);
  });

  it("не меняет прямой вопрос", () => {
    expect(normalizeValue(4, false)).toBe(4);
  });

  it("отклоняет значение вне шкалы", () => {
    expect(() => normalizeValue(6, false)).toThrow(RangeError);
    expect(() => normalizeValue(0, false)).toThrow(RangeError);
  });
});

describe("normalizeToPercent", () => {
  it("переводит шкалу 1–5 в 0–100", () => {
    expect(normalizeToPercent(1)).toBe(0);
    expect(normalizeToPercent(3)).toBe(50);
    expect(normalizeToPercent(5)).toBe(100);
  });
});

describe("scoreDirection", () => {
  it("считает средний балл по направлению", () => {
    const result = scoreDirection(answers("TASKS", [4, 4, 5, 5]), "TASKS");
    expect(result).toMatchObject({ direction: "TASKS", rawScore: 4.5, answersCount: 4 });
    expect(result?.color).toBe("GREEN");
  });

  it("учитывает обратные вопросы", () => {
    const result = scoreDirection(answers("TEAM", [1, 1], true), "TEAM");
    expect(result?.rawScore).toBe(5);
  });

  it("возвращает null без ответов по направлению", () => {
    expect(scoreDirection(answers("TASKS", [3]), "TEAM")).toBeNull();
  });
});

describe("calculateScores", () => {
  it("пропускает направления без ответов", () => {
    const result = calculateScores([...answers("TASKS", [2, 2]), ...answers("TEAM", [4, 4])]);
    expect(result.map((item) => item.direction)).toEqual(["TASKS", "TEAM"]);
  });
});

describe("personalColor", () => {
  it("не включает блок «Я и руководитель»", () => {
    const result = personalColor([
      score("TASKS", 2),
      score("TEAM", 2),
      score("LEADER", 5),
    ]);
    expect(result?.color).toBe("RED");
    expect(result?.directions.map((item) => item.direction)).toEqual(["TASKS", "TEAM"]);
  });

  it("возвращает null, если нет ответов по личным направлениям", () => {
    expect(personalColor([score("LEADER", 5)])).toBeNull();
  });
});

describe("aggregateTeam", () => {
  const submission = (rawScore: number, isLeaderSelf = false) => ({
    scores: [score("TASKS", rawScore), score("TEAM", rawScore)],
    isLeaderSelf,
  });

  it("скрывает данные при трёх ответивших", () => {
    const result = aggregateTeam([
      submission(2),
      submission(2),
      submission(2),
    ]);
    expect(result).toEqual({
      status: "INSUFFICIENT_DATA",
      respondents: 3,
      required: DEFAULT_SCORING_CONFIG.minRespondents,
    });
  });

  it("не считает руководителя в число ответивших", () => {
    const result = aggregateTeam([
      submission(2),
      submission(2),
      submission(2),
      submission(5, true),
    ]);
    expect(result.status).toBe("INSUFFICIENT_DATA");
  });

  it("считает светофор и слабое направление при четырёх ответивших", () => {
    const result = aggregateTeam([
      { scores: [score("TASKS", 2), score("TEAM", 4)], isLeaderSelf: false },
      { scores: [score("TASKS", 2), score("TEAM", 4)], isLeaderSelf: false },
      { scores: [score("TASKS", 2), score("TEAM", 4)], isLeaderSelf: false },
      { scores: [score("TASKS", 2), score("TEAM", 4)], isLeaderSelf: false },
    ]);

    expect(result).toMatchObject({
      status: "OK",
      respondents: 4,
      weakestDirection: "TASKS",
      teamRawScore: 3,
    });
    if (result.status === "OK") {
      expect(result.teamColor).toBe("YELLOW");
      expect(result.directions).toHaveLength(2);
    }
  });

  it("при равенстве направлений выбирает первое по порядку", () => {
    const result = aggregateTeam([
      { scores: [score("TASKS", 3), score("TEAM", 3)], isLeaderSelf: false },
      { scores: [score("TASKS", 3), score("TEAM", 3)], isLeaderSelf: false },
      { scores: [score("TASKS", 3), score("TEAM", 3)], isLeaderSelf: false },
      { scores: [score("TASKS", 3), score("TEAM", 3)], isLeaderSelf: false },
    ]);
    if (result.status === "OK") {
      expect(result.weakestDirection).toBe("TASKS");
    }
  });
});
