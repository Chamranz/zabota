/**
 * Домен каталога психологических инструментов.
 *
 * Здесь только метаданные методик и правила: типы, оси/шкалы, видимость,
 * периодичность и версия. Вопросы и интерпретации — в контенте, подсчёт —
 * в правилах скоринга. Никаких импортов БД, сети и React.
 *
 * В каталог попадают только юридически чистые методики: открытые шкалы IPIP
 * («Большая пятёрка») и собственные шкалы. Лицензируемые методики (Белбин,
 * Маслач, Шейн, Ленсиони) добавляются после юридической проверки.
 */

export const INSTRUMENT_KINDS = [
  "BIG_FIVE",
  "CLIMATE_BURNOUT",
  "CLIMATE_JUSTICE",
  "CLIMATE_COHESION",
  "LEADERSHIP_STYLE",
] as const;

export type InstrumentKind = (typeof INSTRUMENT_KINDS)[number];

/**
 * Кто видит результат: `SELF` — только автор; `SELF_OR_SHARED` — автор решает,
 * открывать ли руководителю (по умолчанию закрыто).
 */
export type InstrumentVisibility = "SELF" | "SELF_OR_SHARED";

export type InstrumentScoring = "MEAN" | "SUM";

export interface InstrumentAxis {
  key: string;
  label: string;
}

export interface InstrumentScale {
  min: number;
  max: number;
}

export interface InstrumentDescriptor {
  key: string;
  kind: InstrumentKind;
  title: string;
  description: string;
  /** Версия методики: изменения ключей/вопросов только с повышением версии. */
  version: string;
  estimatedMinutes: number;
  visibility: InstrumentVisibility;
  scoring: InstrumentScoring;
  scale: InstrumentScale;
  axes: InstrumentAxis[];
  /** true — тест проходит только руководитель. */
  leaderOnly?: boolean;
  /** true — периодический тест (климат), иначе разовый. */
  recurring?: boolean;
  /** Периодичность периодического теста в месяцах (1 — раз в месяц, 3 — раз в квартал). */
  recurringMonths?: number;
}

/**
 * Диапазон интерпретации по оси; границы включительные. Значения — в
 * нормализованном проценте 0–100, как в контенте и в БД (`InstrumentInterpretation`).
 */
export interface InstrumentBand {
  axis: string;
  minScore: number;
  maxScore: number;
  label: string;
  text: string;
}
