import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_LENGTH = 6;
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_WINDOW_MINUTES = 15;
export const OTP_MAX_SENDS_PER_WINDOW = 3;

/** Шестизначный код с ведущими нулями. */
export function generateOtpCode(): string {
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
}

/** Код храним только в виде HMAC: утечка таблицы не даёт кодов. */
export function hashOtpCode(code: string, secret: string): string {
  return createHmac("sha256", secret).update(code).digest("hex");
}

export function verifyOtpCode(code: string, hash: string, secret: string): boolean {
  const candidate = Buffer.from(hashOtpCode(code, secret), "hex");
  const expected = Buffer.from(hash, "hex");

  if (candidate.length !== expected.length) return false;

  return timingSafeEqual(candidate, expected);
}

export function otpExpiresAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + OTP_TTL_MINUTES * 60_000);
}

export function isOtpExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function canAttemptOtp(attempts: number, maxAttempts = OTP_MAX_ATTEMPTS): boolean {
  return attempts < maxAttempts;
}

/** Окно, в котором считаем количество отправок для rate limit. */
export function otpRateWindowStart(now: Date = new Date()): Date {
  return new Date(now.getTime() - OTP_RESEND_WINDOW_MINUTES * 60_000);
}
