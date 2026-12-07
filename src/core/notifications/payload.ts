import type { NotificationPayload, TrafficColorValue } from "./types";

export interface PayloadContext {
  cycleId?: string;
  signalId?: string;
  color?: TrafficColorValue;
}

/**
 * Сборка безопасного payload: только whitelisted поля. Пустые значения не
 * попадают в объект, чтобы в JSON не было лишних ключей и случайных данных.
 */
export function buildSafePayload(
  dedupeKey: string,
  link: string,
  context: PayloadContext = {},
): NotificationPayload {
  return {
    dedupeKey,
    link,
    ...(context.cycleId ? { cycleId: context.cycleId } : {}),
    ...(context.signalId ? { signalId: context.signalId } : {}),
    ...(context.color ? { color: context.color } : {}),
  };
}
