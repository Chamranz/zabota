import type { InstrumentDescriptor, InstrumentKind } from "./types";

/**
 * Каталог методик (метаданные). Вопросы и интерпретации — в контенте.
 *
 * Открытые шкалы IPIP («Большая пятёрка»), собственные шкалы климата и
 * адаптированные короткие формы известных методик (командные роли, карьерные
 * ориентации, выгорание, стиль управления, «свои ограничения»). Адаптированные
 * формы используют собственные формулировки на шкале 1–5 и требуют
 * подтверждения психолога и юридической проверки до пилота.
 */

const bigFiveAxes = [
  { key: "openness", label: "Открытость опыту" },
  { key: "conscientiousness", label: "Добросовестность" },
  { key: "extraversion", label: "Экстраверсия" },
  { key: "agreeableness", label: "Доброжелательность" },
  { key: "emotionalStability", label: "Эмоциональная устойчивость" },
];

const teamRoleAxes = [
  { key: "implementer", label: "Исполнитель" },
  { key: "coordinator", label: "Координатор" },
  { key: "shaper", label: "Формирователь" },
  { key: "plant", label: "Мыслитель" },
  { key: "resourceInvestigator", label: "Разведчик" },
  { key: "monitorEvaluator", label: "Оценщик" },
  { key: "teamWorker", label: "Коллективист" },
  { key: "completerFinisher", label: "Доводчик" },
];

const careerAnchorAxes = [
  { key: "competence", label: "Профессиональная компетентность" },
  { key: "management", label: "Менеджмент" },
  { key: "autonomy", label: "Автономия" },
  { key: "stability", label: "Стабильность" },
  { key: "service", label: "Служение" },
  { key: "challenge", label: "Вызов" },
  { key: "lifestyle", label: "Баланс жизни" },
  { key: "entrepreneurship", label: "Предпринимательство" },
];

const wellbeingAxes = [
  { key: "emotionalComfort", label: "Эмоциональный комфорт" },
  { key: "socialWellbeing", label: "Социальное благополучие" },
  { key: "healthAndActivity", label: "Здоровье и активность" },
];

const burnoutAxes = [
  { key: "exhaustion", label: "Эмоциональное истощение" },
  { key: "depersonalization", label: "Деперсонализация" },
  { key: "accomplishment", label: "Профессиональная реализация" },
];

const managementStyleAxes = [
  { key: "authoritarian", label: "Авторитарный стиль" },
  { key: "liberal", label: "Либеральный стиль" },
  { key: "democratic", label: "Демократический стиль" },
];

const limitsAxes = [
  { key: "selfManagement", label: "Самоуправление" },
  { key: "values", label: "Ясность ценностей" },
  { key: "goals", label: "Ясность целей" },
  { key: "selfDevelopment", label: "Саморазвитие" },
  { key: "influence", label: "Влияние на людей" },
  { key: "teamBuilding", label: "Формирование коллектива" },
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
  {
    key: "team-roles",
    kind: "TEAM_ROLES",
    title: "Командные роли",
    description:
      "Адаптированная короткая форма: твои сильные командные роли. Результат виден только тебе, открыть руководителю можно по желанию.",
    version: "v1",
    estimatedMinutes: 12,
    visibility: "SELF_OR_SHARED",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: teamRoleAxes,
  },
  {
    key: "career-anchors",
    kind: "CAREER_ANCHORS",
    title: "Карьерные ориентации",
    description:
      "Адаптированная короткая форма: что важно в карьере и куда тянет. Результат виден только тебе.",
    version: "v1",
    estimatedMinutes: 12,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: careerAnchorAxes,
  },
  {
    key: "wellbeing",
    kind: "WELLBEING",
    title: "Субъективное благополучие",
    description:
      "Адаптированная короткая форма: эмоциональный фон, поддержка и самочувствие. Результат виден только тебе.",
    version: "v1",
    estimatedMinutes: 5,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: wellbeingAxes,
    recurring: true,
    recurringMonths: 1,
  },
  {
    key: "burnout-mbi",
    kind: "BURNOUT",
    title: "Профессиональное выгорание",
    description:
      "Адаптированная короткая форма: истощение, отстранение и интерес к работе. Результат виден только тебе.",
    version: "v1",
    estimatedMinutes: 8,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: burnoutAxes,
    recurring: true,
    recurringMonths: 1,
  },
  {
    key: "management-style",
    kind: "LEADERSHIP_STYLE",
    title: "Стиль управления по самооценке",
    description:
      "Адаптированная короткая форма: авторитарный, либеральный и демократический стили. Проходит только руководитель; результат виден только ему.",
    version: "v1",
    estimatedMinutes: 10,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: managementStyleAxes,
    leaderOnly: true,
  },
  {
    key: "leadership-limits",
    kind: "LIMITS",
    title: "Свои ограничения",
    description:
      "Адаптированная короткая форма: сильные стороны и зоны роста руководителя. Проходит только руководитель; результат виден только ему.",
    version: "v1",
    estimatedMinutes: 15,
    visibility: "SELF",
    scoring: "MEAN",
    scale: { min: 1, max: 5 },
    axes: limitsAxes,
    leaderOnly: true,
  },
];

export function findInstrument(key: string): InstrumentDescriptor | null {
  return INSTRUMENT_CATALOG.find((instrument) => instrument.key === key) ?? null;
}

export function instrumentsByKind(kind: InstrumentKind): InstrumentDescriptor[] {
  return INSTRUMENT_CATALOG.filter((instrument) => instrument.kind === kind);
}

/** Методики, доступные роли: руководителю — все, сотруднику — без `leaderOnly`. */
export function instrumentsForRole(role: "LEADER" | "MEMBER"): InstrumentDescriptor[] {
  return role === "LEADER"
    ? [...INSTRUMENT_CATALOG]
    : INSTRUMENT_CATALOG.filter((instrument) => !instrument.leaderOnly);
}

/** Методики, которые сотрудник может открыть руководителю (`SELF_OR_SHARED`). */
export function shareableInstruments(): InstrumentDescriptor[] {
  return INSTRUMENT_CATALOG.filter((instrument) => instrument.visibility === "SELF_OR_SHARED");
}
