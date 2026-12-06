import { createHash, randomBytes } from "node:crypto";

export const SESSION_TTL_DAYS = 30;
export const SESSION_COOKIE_NAME = "zabota_session";

/** Opaque-токен: в БД лежит только его хеш, отзыв возможен в любой момент. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionExpiresAt(now: Date = new Date(), days = SESSION_TTL_DAYS): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60_000);
}

export function isSessionExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}
