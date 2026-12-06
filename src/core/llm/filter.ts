import type { Direction } from "@/core/scoring/types";
import {
  EMPLOYEE_ADVICE_MAX,
  EMPLOYEE_ADVICE_MIN,
  type LlmAdvice,
  type LlmLeaderStep,
} from "./types";

/**
 * Пост-фильтр запретов из ТЗ. Модель не ставит диагнозы, не говорит о лекарствах,
 * не обещает снижения нагрузки, не ищет автора псевдонима и не советует санкции.
 * Регулярные выражения намеренно широкие: лучше отбросить сомнительный текст
 * и уйти в фолбэк, чем показать пользователю недопустимую формулировку.
 */
export const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  // Диагнозы, расстройства, медицинские термины.
  /диагноз/i,
  /депресс/i,
  /тревожн\w*\s+расстройств/i,
  /расстройств/i,
  /синдром/i,
  /симптом/i,
  /психиатр/i,
  /клинич/i,
  /психотерап/i,
  /терапи/i,
  /выгорани/i,
  /биполярн/i,
  /шизофрен/i,
  /невроз/i,
  // Лекарства и лечение.
  /лекарств/i,
  /таблетк/i,
  /препарат/i,
  /антидепрессант/i,
  /транквилизатор/i,
  /медикамент/i,
  /лечен/i,
  /лечить/i,
  // Обещания результата и снижения нагрузки.
  /обещаю\w*/i,
  /гарантиру\w*/i,
  /гарантированн/i,
  /снизит\w*\s+нагрузк/i,
  /снижени\w*\s+нагрузк/i,
  /избавит\w*\s+от/i,
  /вылеч\w*/i,
  // Поиск автора псевдонима.
  /кто\s+скрыва/i,
  /узна(ть|й|йте),?\s+кто/i,
  /выясн\w*,?\s+кто/i,
  /определи\w*\s+автора/i,
  /автор\w*\s+ответ/i,
  /сопостав\w*\s+псевдоним/i,
  /раскры\w*\s+(автора|личность|имя)/i,
  // Санкции и кадровые решения против сотрудника.
  /наказ|накаж/i,
  /уволь/i,
  /санкц/i,
  /штраф/i,
  /дисциплинарн/i,
  /депремиров/i,
  /лишить\s+преми/i,
  /понизь\w*\s+в\s+должност/i,
  // Обесценивающие общие советы.
  /меньше\s+волнуй/i,
  /больше\s+гуля/i,
  /не\s+переживай/i,
  /просто\s+расслаб/i,
  /возьми\s+себя\s+в\s+руки/i,
];

/** true — текст содержит недопустимую формулировку. */
export function isForbiddenText(text: string): boolean {
  return FORBIDDEN_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Оставляет только допустимые советы: направление из whitelisted, практика
 * из переданных, текст проходит пост-фильтр. Убирает дубли по practiceId
 * и не отдаёт больше EMPLOYEE_ADVICE_MAX штук.
 */
export function sanitizeEmployeeAdvice(
  advice: readonly LlmAdvice[],
  allowedDirections: readonly Direction[],
  allowedPracticeIds: readonly string[],
): LlmAdvice[] {
  const directions = new Set(allowedDirections);
  const practices = new Set(allowedPracticeIds);
  const seen = new Set<string>();
  const result: LlmAdvice[] = [];

  for (const item of advice) {
    if (result.length >= EMPLOYEE_ADVICE_MAX) break;

    if (!directions.has(item.direction)) continue;
    if (!practices.has(item.practiceId)) continue;
    if (seen.has(item.practiceId)) continue;
    if (isForbiddenText(item.text)) continue;

    seen.add(item.practiceId);
    result.push(item);
  }

  return result;
}

/** Оставляет только допустимые шаги руководителю. */
export function sanitizeLeaderSteps(
  steps: readonly LlmLeaderStep[],
  allowedDirections: readonly Direction[],
): LlmLeaderStep[] {
  const directions = new Set(allowedDirections);

  return steps.filter(
    (step) => directions.has(step.direction) && !isForbiddenText(step.text),
  );
}

/** Минимум валидных советов, чтобы не уходить в фолбэк. */
export function hasEnoughAdvice(advice: readonly LlmAdvice[]): boolean {
  return advice.length >= EMPLOYEE_ADVICE_MIN;
}
