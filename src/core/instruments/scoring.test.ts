import { describe, expect, it } from "vitest";
import type { InstrumentBand } from "./types";
import {
  applyReverseKey,
  scoreInstrument,
  type ScoringQuestion,
} from "./scoring";

const scale = { min: 1, max: 5 };

const bands: InstrumentBand[] = [
  { axis: "a", minScore: 0, maxScore: 39, label: "низко", text: "т1" },
  { axis: "a", minScore: 40, maxScore: 69, label: "средне", text: "т2" },
  { axis: "a", minScore: 70, maxScore: 100, label: "высоко", text: "т3" },
  { axis: "b", minScore: 0, maxScore: 39, label: "низко", text: "т1" },
  { axis: "b", minScore: 40, maxScore: 69, label: "средне", text: "т2" },
  { axis: "b", minScore: 70, maxScore: 100, label: "высоко", text: "т3" },
];

const questions: ScoringQuestion[] = [
  { id: "q1", axis: "a", reverseScored: false },
  { id: "q2", axis: "a", reverseScored: true },
  { id: "q3", axis: "b", reverseScored: false },
];

describe("applyReverseKey", () => {
  it("инвертирует значение при обратном ключе", () => {
    expect(applyReverseKey(2, true, scale)).toBe(4);
    expect(applyReverseKey(1, true, scale)).toBe(5);
  });

  it("не меняет значение без обратного ключа", () => {
    expect(applyReverseKey(2, false, scale)).toBe(2);
  });
});

describe("scoreInstrument", () => {
  it("считает среднее по оси с учётом обратных ключей", () => {
    const result = scoreInstrument({
      axes: ["a", "b"],
      scoring: "MEAN",
      scale,
      questions,
      answers: new Map([
        ["q1", 5],
        ["q2", 1],
        ["q3", 3],
      ]),
      bands,
    });

    const axisA = result.find((item) => item.axis === "a");
    const axisB = result.find((item) => item.axis === "b");

    // q1=5, q2 -> 6-1=5 => mean 5 => 100%.
    expect(axisA?.rawScore).toBe(5);
    expect(axisA?.normalized).toBe(100);
    expect(axisA?.answeredCount).toBe(2);
    expect(axisA?.band?.label).toBe("высоко");

    expect(axisB?.rawScore).toBe(3);
    expect(axisB?.normalized).toBe(50);
    expect(axisB?.band?.label).toBe("средне");
  });

  it("сохраняет порядок осей каталога", () => {
    const result = scoreInstrument({
      axes: ["b", "a"],
      scoring: "MEAN",
      scale,
      questions,
      answers: new Map([["q3", 3]]),
      bands,
    });

    expect(result.map((item) => item.axis)).toEqual(["b", "a"]);
  });

  it("считает нормализацию и границы бэнда 39/40 и 69/70", () => {
    const single = (value: number) => {
      const [first] = scoreInstrument({
        axes: ["a"],
        scoring: "MEAN",
        scale,
        questions: [{ id: "q1", axis: "a", reverseScored: false }],
        answers: new Map([["q1", value]]),
        bands,
      });

      if (!first) throw new Error("нет оси a");

      return first;
    };

    expect(single(2.5).normalized).toBe(38);
    expect(single(2.5).band?.label).toBe("низко");
    expect(single(3).normalized).toBe(50);
    expect(single(3).band?.label).toBe("средне");
    expect(single(3.5).normalized).toBe(63);
    expect(single(3.5).band?.label).toBe("средне");
    expect(single(4).normalized).toBe(75);
    expect(single(4).band?.label).toBe("высоко");
  });

  it("пропускает оси без ответов", () => {
    const result = scoreInstrument({
      axes: ["a", "b"],
      scoring: "MEAN",
      scale,
      questions,
      answers: new Map([["q3", 3]]),
      bands,
    });

    const axisA = result.find((item) => item.axis === "a");

    expect(axisA?.answeredCount).toBe(0);
    expect(axisA?.rawScore).toBe(0);
    expect(axisA?.band).toBeNull();
  });

  it("поддерживает SUM и нормализует по числу ответов", () => {
    const result = scoreInstrument({
      axes: ["a"],
      scoring: "SUM",
      scale,
      questions: [
        { id: "s1", axis: "a", reverseScored: false },
        { id: "s2", axis: "a", reverseScored: false },
        { id: "s3", axis: "a", reverseScored: false },
      ],
      answers: new Map([
        ["s1", 4],
        ["s2", 4],
        ["s3", 4],
      ]),
      bands,
    });

    // 12 из диапазона 3–15 => 75%.
    const [first] = result;
    expect(first?.rawScore).toBe(12);
    expect(first?.normalized).toBe(75);
  });

  it("возвращает null-бэнд, если диапазоны не заданы", () => {
    const result = scoreInstrument({
      axes: ["a"],
      scoring: "MEAN",
      scale,
      questions,
      answers: new Map([["q1", 5]]),
    });

    expect(result[0]?.band).toBeNull();
  });
});
