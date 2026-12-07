import type { Direction, TrafficColor } from "@/core/scoring/types";

/**
 * Версия системного промпта и контракта ответа модели.
 * Меняется только вместе с содержимым промпта; значение пишется в Recommendation
 * и LlmLog, чтобы можно было связать сохранённый текст с версией инструкций.
 */
export const PROMPT_VERSION = "v2";

/** Сотруднику показываем 2–3 совета. */
export const EMPLOYEE_ADVICE_MIN = 2;
export const EMPLOYEE_ADVICE_MAX = 3;

/** Карьерные советы по профилю теста: 2–3 штуки. */
export const INSTRUMENT_ADVICE_MIN = 2;
export const INSTRUMENT_ADVICE_MAX = 3;

/** Руководителю — ровно три шага на неделю (ФТ-14). */
export const LEADER_STEPS_COUNT = 3;

/**
 * Оценка направления в запросе к модели.
 * Только направление, балл и цвет — без имён, псевдонимов и свободного текста.
 */
export interface LlmDirectionScore {
  direction: Direction;
  score: number;
  color: TrafficColor;
}

/** Один совет сотруднику от модели. */
export interface LlmAdvice {
  direction: Direction;
  practiceId: string;
  text: string;
}

/** Один шаг руководителю от модели. */
export interface LlmLeaderStep {
  direction: Direction;
  text: string;
}

/**
 * Запрос на советы сотруднику. Собирается только из whitelisted полей:
 * личный цвет, баллы направлений и список допустимых id практик.
 */
export interface EmployeeAdviceRequest {
  personalColor: TrafficColor;
  directions: LlmDirectionScore[];
  practiceIds: string[];
}

/** Запрос на шаги руководителю: цвет и слабое направление команды, без ПДн. */
export interface LeaderStepsRequest {
  teamColor: TrafficColor;
  weakestDirection: Direction;
  directions: LlmDirectionScore[];
  practiceIds: string[];
}

/** Ось профиля теста в запросе: код, нормализованный балл и бэнд. Без ПДн. */
export interface LlmInstrumentAxis {
  axis: string;
  normalized: number;
  band: string | null;
}

/**
 * Запрос на карьерные советы по профилю теста. Whitelisted поля: оси (от
 * сильной к слабой), необязательный цвет команды и id практик из библиотеки.
 * Ни имён, ни ответов, ни свободного текста.
 */
export interface InstrumentAdviceRequest {
  axes: LlmInstrumentAxis[];
  teamColor: TrafficColor | null;
  practiceKeys: string[];
}

/** Один карьерный совет по профилю теста. */
export interface LlmInstrumentAdvice {
  axis: string;
  practiceKey: string;
  text: string;
}

/**
 * Провайдер LLM за интерфейсом. Домен не знает вендора.
 * Метод возвращает сырой текст ответа модели: разбор и валидацию делает домен.
 */
export interface LlmProvider {
  readonly name: string;
  generateEmployeeAdvice(request: EmployeeAdviceRequest): Promise<string>;
  generateLeaderSteps(request: LeaderStepsRequest): Promise<string>;
  generateInstrumentAdvice(request: InstrumentAdviceRequest): Promise<string>;
}
