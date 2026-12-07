import type {
  InstrumentBand,
  InstrumentScale,
  InstrumentVisibility,
} from "./types";

/** Приведение значения к проценту шкалы с включительным ограничением. */
export function normalizePercent(value: number, scale: InstrumentScale): number {
  const span = scale.max - scale.min;

  if (span <= 0) return 0;

  const clamped = Math.min(scale.max, Math.max(scale.min, value));

  return Math.round(((clamped - scale.min) / span) * 100);
}

/** Среднее по значениям; пустой список даёт 0. */
export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Бэнд интерпретации по оси и значению. Границы включительные: если несколько
 * диапазонов пересекаются, берётся первый подходящий.
 */
export function selectBand(
  bands: readonly InstrumentBand[],
  axis: string,
  value: number,
): InstrumentBand | null {
  return (
    bands.find(
      (band) => band.axis === axis && value >= band.minScore && value <= band.maxScore,
    ) ?? null
  );
}

/** Результат можно открыть руководителю только при видимости SELF_OR_SHARED. */
export function isShareable(visibility: InstrumentVisibility): boolean {
  return visibility === "SELF_OR_SHARED";
}
