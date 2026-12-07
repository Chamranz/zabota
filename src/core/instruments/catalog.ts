import type { InstrumentDescriptor, InstrumentKind } from "./types";

/**
 * Каталог методик (метаданные). Вопросы и интерпретации — в контенте.
 *
 * Первая очередь после MVP по ТЗ — «Большая пятёрка» на открытых шкалах IPIP.
 * Климат и стиль управления — собственные шкалы. Лицензируемые методики
 * (Белбин, Маслач, Шейн, Ленсиони) сюда не входят.
 */

const bigFiveAxes = [
  { key: "openness", label: "Открытость опыту" },
  { key: "conscientiousness", label: "Добросовестность" },
  { key: "extraversion", label: "Экстраверсия" },
  { key: "agreeableness", label: "Доброжелательность" },
  { key: "emotionalStability", label: "Эмоциональная устойчивость" },
];

export const INSTRUMENT_CATALOG: readonly InstrumentDescriptor[] = [
  {
    key: "big-five-ipip",
    kind: "BIG_FIVE",
    title: "Большая пятёрка (IPIP)",
    description:
      "Открытые шкалы IPIP: пять базовых черт. Результат виден только тебе, открыть руководителю можно по желанию.",
    version: "v1",
    estimatedMinutes: 10,
    visibility: "SELF_OR_SHARED",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: bigFiveAxes,
  },
  {
    key: "climate-burnout",
    kind: "CLIMATE_BURNOUT",
    title: "Риск выгорания",
    description:
      "Наша шкала истощения от работы. Результат виден только тебе и не раскрывается руководителю.",
    version: "v1",
    estimatedMinutes: 5,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: [{ key: "burnout", label: "Истощение" }],
    recurring: true,
    recurringMonths: 1,
  },
  {
    key: "climate-justice",
    kind: "CLIMATE_JUSTICE",
    title: "Организационная справедливость",
    description:
      "Наша шкала: насколько решения и правила воспринимаются справедливыми. Результат виден только тебе.",
    version: "v1",
    estimatedMinutes: 5,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: [{ key: "justice", label: "Справедливость" }],
    recurring: true,
    recurringMonths: 1,
  },
  {
    key: "climate-cohesion",
    kind: "CLIMATE_COHESION",
    title: "Сплочённость команды",
    description:
      "Наша шкала сплочённости и взаимной поддержки. Результат виден только тебе.",
    version: "v1",
    estimatedMinutes: 5,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: [{ key: "cohesion", label: "Сплочённость" }],
    recurring: true,
    recurringMonths: 1,
  },
  {
    key: "leadership-style",
    kind: "LEADERSHIP_STYLE",
    title: "Стиль управления",
    description:
      "Наша шкала стиля управления и ограничений. Проходит только руководитель; результат виден только ему.",
    version: "v1",
    estimatedMinutes: 10,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: [
      { key: "direction", label: "Ориентация на задачу" },
      { key: "support", label: "Ориентация на людей" },
      { key: "constraints", label: "Гибкость и ограничения" },
    ],
    leaderOnly: true,
  },
];

export function findInstrument(key: string): InstrumentDescriptor | null {
  return INSTRUMENT_CATALOG.find((instrument) => instrument.key === key) ?? null;
}

export function instrumentsByKind(kind: InstrumentKind): InstrumentDescriptor[] {
  return INSTRUMENT_CATALOG.filter((instrument) => instrument.kind === kind);
}
