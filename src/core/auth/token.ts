import { createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE_NAME = "zabota_session";
/** Окно неактивности: активность продлевает сессию в этих пределах. */
export const SESSION_SLIDING_DAYS = 90;
/** Абсолютный потолок от первого входа, независимо от активности. */
export const SESSION_ABSOLUTE_MAX_DAYS = 365;
/** Продлеваем только при приросте не меньше порога — троттлинг записи в БД. */
export const SESSION_RENEW_THRESHOLD_MS = 24 * 60 * 60_000;

const DAY_MS = 24 * 60 * 60_000;

/** Opaque-токен: в БД лежит только его хеш, отзыв возможен в любой момент. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Срок при создании сессии: окно неактивности от момента входа. */
export function initialSessionExpiresAt(
  now: Date = new Date(),
  slidingDays = SESSION_SLIDING_DAYS,
): Date {
  return new Date(now.getTime() + slidingDays * DAY_MS);
}

/**
 * Скользящий срок: now + окно неактивности, но не позже абсолютного потолка
 * от момента первого входа (createdAt).
 */
export function slidingSessionExpiresAt(
  createdAt: Date,
  now: Date = new Date(),
  slidingDays = SESSION_SLIDING_DAYS,
  absoluteMaxDays = SESSION_ABSOLUTE_MAX_DAYS,
): Date {
  const sliding = now.getTime() + slidingDays * DAY_MS;
  const cap = createdAt.getTime() + absoluteMaxDays * DAY_MS;

  return new Date(Math.min(sliding, cap));
}

/** Стоит ли записывать продление: только при заметном приросте срока. */
export function shouldRenewSession(
  currentExpiresAt: Date,
  nextExpiresAt: Date,
  thresholdMs = SESSION_RENEW_THRESHOLD_MS,
): boolean {
  return nextExpiresAt.getTime() - currentExpiresAt.getTime() >= thresholdMs;
}

export function isSessionExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

/**
 * maxAge сессионной куки: держим до абсолютного потолка, реальный срок
 * проверяет БД при каждом запросе.
 */
export function sessionCookieMaxAgeSeconds(
  absoluteMaxDays = SESSION_ABSOLUTE_MAX_DAYS,
): number {
  return absoluteMaxDays * 24 * 60 * 60;
}
