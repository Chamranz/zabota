import type { Direction } from "./types";

export interface ScoringConfig {
  /** Минимум шкалы. */
  scaleMin: number;
  /** Максимум шкалы. */
  scaleMax: number;
  /** От какого балла зона зелёная. */
  greenMin: number;
  /** От какого балла зона жёлтая; ниже — красная. */
  yellowMin: number;
  /**
   * Минимум ответивших/открытых профилей, иначе данные не показываем.
   *
   * Осознанное продуктовое решение: порог снижен с 4 до 2 (запрос заказчика).
   * Инвариант «агрегаты только при 4+» заменён на «агрегаты только при 2+».
   */
  minRespondents: number;
}

/**
 * Стартовые пороги из ТЗ: 3,5 и 2,5 — экспертная договорённость для шкалы 1–5,
 * а не нормы. После пилота сверяем и сдвигаем.
 */
export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  scaleMin: 1,
  scaleMax: 5,
  greenMin: 3.5,
  yellowMin: 2.5,
  minRespondents: 2,
};

/** Блок «Я и руководитель» не входит в личный цвет. */
export const PERSONAL_COLOR_DIRECTIONS: readonly Direction[] = ["TASKS", "TEAM"];
