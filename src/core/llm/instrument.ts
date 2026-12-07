import { z } from "zod";
import type { TrafficColor } from "@/core/scoring/types";
import { isForbiddenText } from "./filter";
import { extractJson } from "./schema";
import {
  INSTRUMENT_ADVICE_MAX,
  INSTRUMENT_ADVICE_MIN,
  type InstrumentAdviceRequest,
  type LlmInstrumentAdvice,
  type LlmInstrumentAxis,
} from "./types";

/**
 * Карьерные советы по профилю теста. Чистый домен: сборка whitelisted запроса,
 * zod-схема ответа, пост-фильтр запретов и фолбэк из библиотеки практик.
 * На вход модели — только коды осей, баллы, бэнд и (опционально) цвет команды.
 */

export interface CareerPracticeInput {
  key: string;
  axis: string;
  title: string;
  summary: string;
}

/** Оси от самой сильной к слабой: карьерные советы опираются на сильные стороны. */
export function orderAxesStrongestFirst(
  axes: readonly LlmInstrumentAxis[],
): LlmInstrumentAxis[] {
  return [...axes].sort((left, right) => right.normalized - left.normalized);
}

/** Запрос на карьерные советы: только сильнейшие оси и практики к ним. */
export function buildInstrumentAdviceRequest(input: {
  axes: readonly LlmInstrumentAxis[];
  teamColor: TrafficColor | null;
  practices: readonly CareerPracticeInput[];
}): InstrumentAdviceRequest {
  const axes = orderAxesStrongestFirst(input.axes).slice(0, INSTRUMENT_ADVICE_MAX);
  const allowedAxes = new Set(axes.map((item) => item.axis));

  const practiceKeys = input.practices
    .filter((practice) => allowedAxes.has(practice.axis))
    .map((practice) => practice.key);

  return { axes, teamColor: input.teamColor, practiceKeys };
}

/** Схема ответа модели: 2–3 карьерных совета по оси и практике. */
export const instrumentAdviceSchema = z.object({
  advice: z
    .array(
      z.object({
        axis: z.string().trim().min(1),
        practiceKey: z.string().trim().min(1),
        text: z.string().trim().min(1).max(600),
      }),
    )
    .min(INSTRUMENT_ADVICE_MIN)
    .max(INSTRUMENT_ADVICE_MAX),
});

export function parseInstrumentAdvice(raw: string): LlmInstrumentAdvice[] | null {
  const json = extractJson(raw);

  if (json === undefined) return null;

  const parsed = instrumentAdviceSchema.safeParse(json);

  return parsed.success ? parsed.data.advice : null;
}

/** Оставляет только допустимые советы: ось и практика из whitelisted, без дублей. */
export function sanitizeInstrumentAdvice(
  advice: readonly LlmInstrumentAdvice[],
  allowedAxes: readonly string[],
  allowedPracticeKeys: readonly string[],
): LlmInstrumentAdvice[] {
  const axes = new Set(allowedAxes);
  const practices = new Set(allowedPracticeKeys);
  const seen = new Set<string>();
  const result: LlmInstrumentAdvice[] = [];

  for (const item of advice) {
    if (result.length >= INSTRUMENT_ADVICE_MAX) break;
    if (!axes.has(item.axis)) continue;
    if (!practices.has(item.practiceKey)) continue;
    if (seen.has(item.practiceKey)) continue;
    if (isForbiddenText(item.text)) continue;

    seen.add(item.practiceKey);
    result.push(item);
  }

  return result;
}

/** Фолбэк: по одной практике на каждую из сильнейших осей. */
export function buildFallbackInstrumentAdvice(
  practices: readonly CareerPracticeInput[],
  orderedAxisKeys: readonly string[],
  limit = INSTRUMENT_ADVICE_MAX,
): LlmInstrumentAdvice[] {
  const result: LlmInstrumentAdvice[] = [];

  for (const axis of orderedAxisKeys) {
    if (result.length >= limit) break;

    const practice = practices.find(
      (item) => item.axis === axis && !result.some((advice) => advice.practiceKey === item.key),
    );

    if (practice) {
      result.push({ axis: practice.axis, practiceKey: practice.key, text: practice.summary });
    }
  }

  return result;
}
