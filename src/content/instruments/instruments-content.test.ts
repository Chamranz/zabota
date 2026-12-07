import { describe, expect, it } from "vitest";
import { INSTRUMENT_CATALOG } from "@/core/instruments/catalog";
import {
  INSTRUMENT_CONTENT,
  NEEDS_PSYCHOLOGIST_REVIEW,
  PSYCHOLOGIST_REVIEW_NOTE,
  findInstrumentContent,
} from "./index";

describe("контент психологических тестов", () => {
  it("покрывает весь каталог методик и совпадает по версии", () => {
    for (const instrument of INSTRUMENT_CATALOG) {
      const content = findInstrumentContent(instrument.key);

      expect(content, `нет контента для ${instrument.key}`).not.toBeNull();
      expect(content?.version).toBe(instrument.version);
    }
  });

  it("использует только оси из каталога и непустые вопросы", () => {
    for (const content of INSTRUMENT_CONTENT) {
      const instrument = INSTRUMENT_CATALOG.find((item) => item.key === content.key);
      const axisKeys = new Set(instrument?.axes.map((axis) => axis.key) ?? []);

      expect(content.questions.length).toBeGreaterThan(0);

      for (const question of content.questions) {
        expect(axisKeys.has(question.axis), `${content.key}: неизвестная ось ${question.axis}`).toBe(
          true,
        );
        expect(question.text.trim().length).toBeGreaterThan(0);
        expect(typeof question.reverseScored).toBe("boolean");
      }

      // Каждая ось каталога должна иметь хотя бы один вопрос.
      for (const axis of instrument?.axes ?? []) {
        expect(
          content.questions.some((question) => question.axis === axis.key),
          `${content.key}: нет вопросов по оси ${axis.key}`,
        ).toBe(true);
      }
    }
  });

  it("закрывает каждую ось диапазонами 0–100 без разрывов и пересечений", () => {
    for (const content of INSTRUMENT_CONTENT) {
      const axes = [...new Set(content.interpretations.map((band) => band.axis))];

      for (const axis of axes) {
        const bands = content.interpretations
          .filter((band) => band.axis === axis)
          .sort((left, right) => left.minScore - right.minScore);

        const first = bands[0];
        const last = bands[bands.length - 1];

        expect(first).toBeDefined();
        expect(last).toBeDefined();
        expect(first?.minScore).toBe(0);
        expect(last?.maxScore).toBe(100);

        for (let index = 1; index < bands.length; index += 1) {
          const current = bands[index];
          const previous = bands[index - 1];
          expect(current?.minScore).toBe((previous?.maxScore ?? -1) + 1);
        }

        for (const band of bands) {
          expect(band.label.trim().length).toBeGreaterThan(0);
          expect(band.text.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("не содержит диагнозов и медицинских терминов", () => {
    const serialized = JSON.stringify(INSTRUMENT_CONTENT).toLowerCase();

    expect(serialized).not.toContain("диагноз");
    expect(serialized).not.toContain("лекарств");
    expect(serialized).not.toContain("таблет");
    expect(serialized).not.toContain("депресс");
  });

  it("помечает контент как требующий проверки психолога", () => {
    expect(NEEDS_PSYCHOLOGIST_REVIEW).toBe(true);
    expect(PSYCHOLOGIST_REVIEW_NOTE.length).toBeGreaterThan(0);
  });
});
