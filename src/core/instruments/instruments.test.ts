import { describe, expect, it } from "vitest";
import {
  findInstrument,
  INSTRUMENT_CATALOG,
  instrumentsByKind,
  instrumentsForRole,
  shareableInstruments,
} from "./catalog";
import { isShareable, mean, normalizePercent, selectBand } from "./rules";
import type { InstrumentBand } from "./types";

describe("каталог инструментов", () => {
  it("содержит Большую пятёрку с пятью осями", () => {
    const bigFive = findInstrument("big-five-ipip");

    expect(bigFive).not.toBeNull();
    expect(bigFive?.axes).toHaveLength(5);
    expect(bigFive?.visibility).toBe("SELF_OR_SHARED");
    expect(bigFive?.version).toBe("v1");
  });

  it("у каждой методики есть версия, оси и оценка времени", () => {
    for (const instrument of INSTRUMENT_CATALOG) {
      expect(instrument.version.length).toBeGreaterThan(0);
      expect(instrument.axes.length).toBeGreaterThan(0);
      expect(instrument.estimatedMinutes).toBeGreaterThan(0);
      expect(instrument.scale.max).toBeGreaterThan(instrument.scale.min);
    }
  });

  it("не включает лицензируемые методики", () => {
    const keys = INSTRUMENT_CATALOG.map((instrument) => instrument.key).join(" ");

    expect(keys).not.toContain("belbin");
    expect(keys).not.toContain("maslach");
    expect(keys).not.toContain("schein");
  });

  it("тест стиля управления только для руководителя", () => {
    expect(instrumentsByKind("LEADERSHIP_STYLE").every((i) => i.leaderOnly)).toBe(true);
  });

  it("сотрудник не видит leaderOnly-методики, а руководитель видит все", () => {
    const memberKeys = instrumentsForRole("MEMBER").map((instrument) => instrument.key);
    const leaderKeys = instrumentsForRole("LEADER").map((instrument) => instrument.key);

    expect(memberKeys).not.toContain("leadership-style");
    expect(memberKeys).not.toContain("management-style");
    expect(memberKeys).not.toContain("leadership-limits");
    expect(memberKeys).toContain("big-five-ipip");
    expect(memberKeys).toContain("team-roles");

    expect(leaderKeys).toHaveLength(INSTRUMENT_CATALOG.length);
    expect(leaderKeys).toContain("leadership-style");
  });

  it("открыть руководителю можно только SELF_OR_SHARED-методики", () => {
    const shareable = shareableInstruments().map((instrument) => instrument.key);

    expect(shareable).toContain("big-five-ipip");
    expect(shareable).toContain("team-roles");
    expect(shareable).not.toContain("career-anchors");
    expect(shareable).not.toContain("wellbeing");
    expect(shareable.every((key) => !findInstrument(key)?.leaderOnly)).toBe(true);
  });
});

describe("правила инструментов", () => {
  it("normalizePercent считает границы шкалы", () => {
    const scale = { min: 1, max: 5 };

    expect(normalizePercent(1, scale)).toBe(0);
    expect(normalizePercent(5, scale)).toBe(100);
    expect(normalizePercent(3, scale)).toBe(50);
  });

  it("normalizePercent ограничивает выход за шкалу", () => {
    const scale = { min: 1, max: 5 };

    expect(normalizePercent(0, scale)).toBe(0);
    expect(normalizePercent(9, scale)).toBe(100);
  });

  it("mean игнорирует пустой список", () => {
    expect(mean([])).toBe(0);
    expect(mean([2, 4])).toBe(3);
  });

  it("selectBand использует включительные границы", () => {
    const bands: InstrumentBand[] = [
      { axis: "openness", minScore: 0, maxScore: 39, label: "низкий", text: "…" },
      { axis: "openness", minScore: 40, maxScore: 100, label: "высокий", text: "…" },
    ];

    expect(selectBand(bands, "openness", 0)?.label).toBe("низкий");
    expect(selectBand(bands, "openness", 39)?.label).toBe("низкий");
    expect(selectBand(bands, "openness", 40)?.label).toBe("высокий");
    expect(selectBand(bands, "openness", 101)).toBeNull();
  });

  it("isShareable зависит от видимости", () => {
    expect(isShareable("SELF_OR_SHARED")).toBe(true);
    expect(isShareable("SELF")).toBe(false);
  });
});
