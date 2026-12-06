import { describe, expect, it } from "vitest";
import { firstUnansweredIndex, progress } from "./progress";

const questions = [{ id: "q1" }, { id: "q2" }, { id: "q3" }, { id: "q4" }];

describe("прогресс опроса", () => {
  it("считает частичный прогресс", () => {
    expect(progress(questions, [{ questionId: "q1" }, { questionId: "q3" }])).toEqual({
      answered: 2,
      total: 4,
      percent: 50,
      complete: false,
    });
  });

  it("считает завершённый опрос", () => {
    const answers = questions.map((question) => ({ questionId: question.id }));

    expect(progress(questions, answers)).toEqual({
      answered: 4,
      total: 4,
      percent: 100,
      complete: true,
    });
  });

  it("не учитывает ответы на чужие вопросы", () => {
    expect(progress(questions, [{ questionId: "q1" }, { questionId: "foreign" }])).toEqual({
      answered: 1,
      total: 4,
      percent: 25,
      complete: false,
    });
  });

  it("возвращает нулевой прогресс для пустого списка", () => {
    expect(progress([], [])).toEqual({
      answered: 0,
      total: 0,
      percent: 0,
      complete: false,
    });
  });

  it("находит первый неотвеченный вопрос", () => {
    expect(firstUnansweredIndex(questions, [])).toBe(0);
    expect(firstUnansweredIndex(questions, [{ questionId: "q1" }])).toBe(1);
    expect(firstUnansweredIndex(questions, [{ questionId: "q2" }])).toBe(0);
  });

  it("возвращает null, когда все вопросы отвечены", () => {
    const answers = questions.map((question) => ({ questionId: question.id }));

    expect(firstUnansweredIndex(questions, answers)).toBeNull();
    expect(firstUnansweredIndex([], [])).toBeNull();
  });
});
