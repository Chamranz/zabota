import { createHash } from "node:crypto";

/** SHA-256 в hex. Используется для хеша документа и IP-адреса. */
export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Хеш текста согласия. Нормализация NFC защищает от разного
 * представления одних и тех же символов на разных платформах.
 */
export function hashConsentDocument(text: string): string {
  return sha256Hex(text.normalize("NFC"));
}

/**
 * Необратимый хеш IP-адреса с секретной солью.
 * Открытый IP не хранится и не логируется.
 */
export function hashIp(ip: string, pepper: string): string {
  return sha256Hex(`${pepper}:${ip.trim()}`);
}
