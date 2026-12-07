/**
 * Контент психологических тестов: вопросы и интерпретации.
 *
 * Правила контента:
 * - только закрытые вопросы (шкала 1–5), без свободного текста на входе;
 * - интерпретации — заранее написанные тексты по диапазонам, без диагнозов и
 *   медицинских терминов; все они требуют подтверждения психолога;
 * - диапазоны интерпретаций задаются в нормализованном проценте (0–100),
 *   поэтому не зависят от способа подсчёта (MEAN/SUM) и шкалы.
 */

/** Один вопрос теста: ось, формулировка и признак обратного ключа. */
export interface InstrumentQuestionContent {
  axis: string;
  text: string;
  /** true — значение инвертируется при подсчёте (value -> scale.max + scale.min - value). */
  reverseScored: boolean;
}

/** Диапазон интерпретации по оси. Границы включительные, значения — 0–100. */
export interface InstrumentInterpretationContent {
  axis: string;
  minScore: number;
  maxScore: number;
  label: string;
  text: string;
}

/** Контент одного теста, привязанный к ключу каталога. */
export interface InstrumentContent {
  key: string;
  version: string;
  questions: readonly InstrumentQuestionContent[];
  interpretations: readonly InstrumentInterpretationContent[];
}

/** Три стандартных диапазона нормализованного процента: низкий/средний/высокий. */
export const BAND_LOW = { minScore: 0, maxScore: 39 } as const;
export const BAND_MID = { minScore: 40, maxScore: 69 } as const;
export const BAND_HIGH = { minScore: 70, maxScore: 100 } as const;
