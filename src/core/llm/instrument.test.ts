import { describe, expect, it } from "vitest";
import {
  buildFallbackInstrumentAdvice,
  buildInstrumentAdviceRequest,
  orderAxesStrongestFirst,
  parseInstrumentAdvice,
  sanitizeInstrumentAdvice,
  type CareerPracticeInput,
} from "./instrument";
import type { LlmInstrumentAdvice } from "./types";

const practices: CareerPracticeInput[] = [
  { key: "openness_a", axis: "openness", title: "A", summary: "Совет по открытости 1" },
  { key: "openness_b", axis: "openness", title: "B", summary: "Совет по открытости 2" },
  { key: "extraversion_a", axis: "extraversion", title: "C", summary: "Совет по экстраверсии" },
  { key: "cohesion_a", axis: "cohesion", title: "D", summary: "Совет по сплочённости" },
];

describe("buildInstrumentAdviceRequest", () => {
  it("сортирует оси от сильной к слабой и берёт только практики этих осей", () => {
    const request = buildInstrumentAdviceRequest({
      axes: [
        { axis: "cohesion", normalized: 30, band: "низко" },
        { axis: "openness", normalized: 80, band: "высоко" },
        { axis: "extraversion", normalized: 55, band: "средне" },
      ],
      teamColor: "GREEN",
      practices,
    });

    expect(request.axes.map((item) => item.axis)).toEqual([
      "openness",
      "extraversion",
      "cohesion",
    ]);
    expect(request.practiceKeys).toEqual(["openness_a", "openness_b", "extraversion_a", "cohesion_a"]);
    expect(request.teamColor).toBe("GREEN");
  });

  it("не отправляет ничего, кроме whitelisted полей", () => {
    const request = buildInstrumentAdviceRequest({
      axes: [{ axis: "openness", normalized: 80, band: null }],
      teamColor: null,
      practices,
    });

    const keys = Object.keys(request);
    expect(keys.sort()).toEqual(["axes", "practiceKeys", "teamColor"]);
    expect(JSON.stringify(request)).not.toMatch(/email|name|userId/i);
  });
});

describe("orderAxesStrongestFirst", () => {
  it("сохраняет порядок при равных баллах", () => {
    const ordered = orderAxesStrongestFirst([
      { axis: "a", normalized: 50, band: null },
      { axis: "b", normalized: 50, band: null },
    ]);

    expect(ordered.map((item) => item.axis)).toEqual(["a", "b"]);
  });
});

describe("parseInstrumentAdvice", () => {
  it("разбирает валидный JSON и markdown-ограждение", () => {
    const json = JSON.stringify({
      advice: [
        { axis: "openness", practiceKey: "openness_a", text: "Совет 1" },
        { axis: "extraversion", practiceKey: "extraversion_a", text: "Совет 2" },
      ],
    });

    expect(parseInstrumentAdvice(json)).toHaveLength(2);
    expect(parseInstrumentAdvice("```json\n" + json + "\n```")).toHaveLength(2);
  });

  it("возвращает null на невалидном ответе", () => {
    expect(parseInstrumentAdvice("не json")).toBeNull();
    expect(parseInstrumentAdvice(JSON.stringify({ advice: [] }))).toBeNull();
  });
});

describe("sanitizeInstrumentAdvice", () => {
  const allowed: LlmInstrumentAdvice[] = [
    { axis: "openness", practiceKey: "openness_a", text: "Ок" },
    { axis: "unknown", practiceKey: "openness_a", text: "Чужая ось" },
    { axis: "openness", practiceKey: "unknown_key", text: "Чужая практика" },
    { axis: "openness", practiceKey: "openness_a", text: "Дубль" },
    { axis: "openness", practiceKey: "openness_b", text: "Поставим диагноз" },
  ];

  it("фильтрует оси, практики, дубли и запрещённый текст", () => {
    const clean = sanitizeInstrumentAdvice(allowed, ["openness"], ["openness_a", "openness_b"]);

    expect(clean).toHaveLength(1);
    expect(clean[0]?.practiceKey).toBe("openness_a");
  });
});

describe("buildFallbackInstrumentAdvice", () => {
  it("берёт по одной практике на каждую из сильнейших осей", () => {
    const fallback = buildFallbackInstrumentAdvice(
      practices,
      ["openness", "extraversion", "cohesion"],
      3,
    );

    expect(fallback.map((item) => item.practiceKey)).toEqual([
      "openness_a",
      "extraversion_a",
      "cohesion_a",
    ]);
  });

  it("уважает лимит", () => {
    const fallback = buildFallbackInstrumentAdvice(practices, ["openness"], 3);
    expect(fallback).toHaveLength(1);
  });
});
