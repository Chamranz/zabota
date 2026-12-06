import { createHash } from "node:crypto";

/**
 * Хеш обезличенного запроса к LLM: связывает запись журнала с конкретной
 * генерацией, не раскрывая содержимого и не содержа идентификаторов.
 */
export function hashRequest(request: unknown): string {
  return createHash("sha256").update(JSON.stringify(request)).digest("hex");
}
