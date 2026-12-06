import { describe, expect, it } from "vitest";
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  canAttemptOtp,
  generateOtpCode,
  hashOtpCode,
  isOtpExpired,
  otpExpiresAt,
  otpRateWindowStart,
  verifyOtpCode,
} from "./otp";
import {
  generateSessionToken,
  hashSessionToken,
  isSessionExpired,
  sessionExpiresAt,
} from "./token";

const SECRET = "test-secret-for-otp-hashing";

describe("OTP", () => {
  it("генерирует код нужной длины с ведущими нулями", () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateOtpCode();
      expect(code).toHaveLength(OTP_LENGTH);
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it("проверяет код по хешу и отклоняет неверный", () => {
    const code = "042317";
    const hash = hashOtpCode(code, SECRET);

    expect(verifyOtpCode(code, hash, SECRET)).toBe(true);
    expect(verifyOtpCode("042318", hash, SECRET)).toBe(false);
    expect(verifyOtpCode(code, hash, "other-secret")).toBe(false);
  });

  it("не падает на хеше неверной длины", () => {
    expect(verifyOtpCode("042317", "abc", SECRET)).toBe(false);
  });

  it("считает срок жизни кода", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(isOtpExpired(otpExpiresAt(now), now)).toBe(false);
    expect(isOtpExpired(otpExpiresAt(now), new Date(now.getTime() + 10 * 60_000))).toBe(true);
  });

  it("ограничивает число попыток", () => {
    expect(canAttemptOtp(0)).toBe(true);
    expect(canAttemptOtp(OTP_MAX_ATTEMPTS - 1)).toBe(true);
    expect(canAttemptOtp(OTP_MAX_ATTEMPTS)).toBe(false);
  });

  it("строит окно rate limit", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(otpRateWindowStart(now).toISOString()).toBe("2026-11-29T11:45:00.000Z");
  });
});

describe("сессионные токены", () => {
  it("генерирует разные токены", () => {
    const tokens = new Set(Array.from({ length: 20 }, () => generateSessionToken()));
    expect(tokens.size).toBe(20);
  });

  it("хеширует токен детерминированно", () => {
    const token = generateSessionToken();
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toBe(hashSessionToken(generateSessionToken()));
  });

  it("считает срок жизни сессии", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(isSessionExpired(sessionExpiresAt(now), now)).toBe(false);
    expect(isSessionExpired(sessionExpiresAt(now, 1), new Date(now.getTime() + 86_400_000))).toBe(
      true,
    );
  });
});
