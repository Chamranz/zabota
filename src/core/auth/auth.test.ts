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
  SESSION_ABSOLUTE_MAX_DAYS,
  SESSION_SLIDING_DAYS,
  generateSessionToken,
  hashSessionToken,
  initialSessionExpiresAt,
  isSessionExpired,
  shouldRenewSession,
  slidingSessionExpiresAt,
} from "./token";
import { LOGIN_PATH, isLoginEntryPath } from "./routes";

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
  const DAY_MS = 24 * 60 * 60_000;

  it("генерирует разные токены", () => {
    const tokens = new Set(Array.from({ length: 20 }, () => generateSessionToken()));
    expect(tokens.size).toBe(20);
  });

  it("хеширует токен детерминированно", () => {
    const token = generateSessionToken();
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toBe(hashSessionToken(generateSessionToken()));
  });

  it("при создании задаёт окно неактивности", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(initialSessionExpiresAt(now).getTime()).toBe(
      now.getTime() + SESSION_SLIDING_DAYS * DAY_MS,
    );
  });

  it("скользящее окно продлевает активную сессию", () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const activeNow = new Date("2026-02-01T00:00:00Z");
    expect(slidingSessionExpiresAt(createdAt, activeNow).getTime()).toBe(
      activeNow.getTime() + SESSION_SLIDING_DAYS * DAY_MS,
    );
  });

  it("скользящее окно не превышает абсолютный потолок", () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const lateNow = new Date("2027-06-01T00:00:00Z");
    expect(slidingSessionExpiresAt(createdAt, lateNow).getTime()).toBe(
      createdAt.getTime() + SESSION_ABSOLUTE_MAX_DAYS * DAY_MS,
    );
  });

  it("считает истечение по сроку", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(isSessionExpired(new Date(now.getTime() + 1_000), now)).toBe(false);
    expect(isSessionExpired(now, now)).toBe(true);
  });

  it("продлевает только при заметном приросте срока", () => {
    const base = new Date("2026-11-29T12:00:00Z");
    expect(shouldRenewSession(base, new Date(base.getTime() + 2 * DAY_MS))).toBe(true);
    expect(shouldRenewSession(base, new Date(base.getTime() + 60_000))).toBe(false);
  });
});

describe("точка входа логина", () => {
  it("распознаёт страницу ввода почты", () => {
    expect(isLoginEntryPath(LOGIN_PATH)).toBe(true);
    expect(isLoginEntryPath("/login/verify")).toBe(false);
    expect(isLoginEntryPath("/profile")).toBe(false);
  });
});
