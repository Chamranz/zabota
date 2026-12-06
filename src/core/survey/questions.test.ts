import { describe, expect, it } from "vitest";
import type { Direction } from "@/core/scoring/types";
import { isQuestionAllowed, questionsForSubmission } from "./questions";
import type { SurveyQuestionView } from "./types";

function question(sortOrder: number, direction: Direction): SurveyQuestionView {
  return {
    id: `q-${sortOrder}`,
    direction,
    sortOrder,
    text: `Вопрос ${sortOrder}`,
    reverseScored: false,
  };
}

const questions: SurveyQuestionView[] = [
  question(5, "TEAM"),
  question(9, "LEADER"),
  question(1, "TASKS"),
  question(12, "LEADER"),
  question(2, "TASKS"),
  question(6, "TEAM"),
  question(3, "TASKS"),
  question(7, "TEAM"),
  question(4, "TASKS"),
  question(10, "LEADER"),
  question(8, "TEAM"),
  question(11, "LEADER"),
];

describe("выбор вопросов для submission", () => {
  it("отдаёт сотруднику все 12 вопросов по порядку", () => {
    const result = questionsForSubmission(questions, false);

    expect(result).toHaveLength(12);
    expect(result.map((item) => item.sortOrder)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
  });

  it("исключает блок LEADER для руководителя и оставляет 8 вопросов", () => {
    const result = questionsForSubmission(questions, true);

    expect(result).toHaveLength(8);
    expect(result.every((item) => item.direction !== "LEADER")).toBe(true);
    expect(result.map((item) => item.sortOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("не мутирует исходный массив", () => {
    const snapshot = questions.map((item) => item.id);

    questionsForSubmission(questions, true);

    expect(questions.map((item) => item.id)).toEqual(snapshot);
  });

  it("проверяет допустимость вопроса для руководителя", () => {
    expect(isQuestionAllowed({ direction: "TASKS" }, true)).toBe(true);
    expect(isQuestionAllowed({ direction: "TEAM" }, true)).toBe(true);
    expect(isQuestionAllowed({ direction: "LEADER" }, true)).toBe(false);
    expect(isQuestionAllowed({ direction: "LEADER" }, false)).toBe(true);
  });
});
