import { mean, normalizePercent, selectBand } from "./rules";
import type {
  InstrumentBand,
  InstrumentScale,
  InstrumentScoring,
} from "./types";

/**
 * Скоринг психологических тестов. Чистые функции без I/O.
 *
 * Правила:
 * - обратный ключ: value -> scale.max + scale.min - value;
 * - MEAN — среднее по оси, SUM — сумма;
 * - нормализация приводится к проценту 0–100 с учётом шкалы и числа ответов;
 * - бэнд интерпретации выбирается по нормализованному значению (границы 0–100).
 */

export interface ScoringQuestion {
  id: string;
  axis: string;
  reverseScored: boolean;
}

export interface AxisScore {
  axis: string;
  rawScore: number;
  normalized: number;
  band: InstrumentBand | null;
  answeredCount: number;
}

export interface ScoreInput {
  /** Оси в порядке каталога: результат сохраняет этот порядок. */
  axes: readonly string[];
  scoring: InstrumentScoring;
  scale: InstrumentScale;
  questions: readonly ScoringQuestion[];
  answers: ReadonlyMap<string, number>;
  bands?: readonly InstrumentBand[];
}

/** Значение с учётом обратного ключа. */
export function applyReverseKey(
  value: number,
  reverseScored: boolean,
  scale: InstrumentScale,
): number {
  return reverseScored ? scale.max + scale.min - value : value;
}

/** Нормализация оси в процент 0–100 с учётом способа подсчёта и числа ответов. */
function normalizeAxis(
  raw: number,
  scoring: InstrumentScoring,
  scale: InstrumentScale,
  answeredCount: number,
): number {
  const factor = scoring === "SUM" ? answeredCount : 1;

  return normalizePercent(raw, {
    min: scale.min * factor,
    max: scale.max * factor,
  });
}

/**
 * Баллы по осям. Для каждой оси каталога возвращается результат; оси без
 * ответов дают `rawScore = 0`, `band = null` и `answeredCount = 0`.
 */
export function scoreInstrument(input: ScoreInput): AxisScore[] {
  const { axes, scoring, scale, questions, answers, bands = [] } = input;

  return axes.map((axis) => {
    const axisQuestions = questions.filter((question) => question.axis === axis);
    const values: number[] = [];

    for (const question of axisQuestions) {
      const value = answers.get(question.id);

      if (value === undefined) continue;

      values.push(applyReverseKey(value, question.reverseScored, scale));
    }

    const answeredCount = values.length;
    const rawScore = scoring === "SUM" ? sum(values) : mean(values);
    const normalized = normalizeAxis(rawScore, scoring, scale, answeredCount);
    const band = answeredCount > 0 ? selectBand(bands, axis, normalized) : null;

    return { axis, rawScore, normalized, band, answeredCount };
  });
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
