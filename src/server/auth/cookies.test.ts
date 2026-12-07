import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { store } = vi.hoisted(() => {
  const store = { set: vi.fn(), delete: vi.fn(), get: vi.fn() };
  return { store };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => store),
}));

import {
  clearSessionCookie,
  getSessionTokenFromCookies,
  sessionCookieOptions,
  setSessionCookie,
} from "./cookies";
import { SESSION_ABSOLUTE_MAX_DAYS, SESSION_COOKIE_NAME } from "@/core/auth/token";

beforeEach(() => {
  vi.clearAllMocks();
  store.get.mockReturnValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sessionCookieOptions", () => {
  it("по HTTPS: httpOnly, lax, secure, долгий maxAge", () => {
    vi.stubEnv("APP_URL", "https://zabota.example");

    expect(sessionCookieOptions()).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: SESSION_ABSOLUTE_MAX_DAYS * 24 * 60 * 60,
    });
  });

  it("по HTTP: без флага secure (кука сохраняется и на IP)", () => {
    vi.stubEnv("APP_URL", "http://localhost:3000");

    expect(sessionCookieOptions().secure).toBe(false);
  });
});

describe("setSessionCookie / clearSessionCookie", () => {
  it("устанавливает cookie под именем сессии с атрибутами", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await setSessionCookie("token-123");

    expect(store.set).toHaveBeenCalledTimes(1);
    expect(store.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: SESSION_COOKIE_NAME,
        value: "token-123",
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      }),
    );
  });

  it("удаляет cookie сессии", async () => {
    await clearSessionCookie();

    expect(store.delete).toHaveBeenCalledWith(SESSION_COOKIE_NAME);
  });

  it("читает токен из cookie", async () => {
    store.get.mockReturnValue({ value: "abc" });

    await expect(getSessionTokenFromCookies()).resolves.toBe("abc");
  });

  it("возвращает null без cookie", async () => {
    await expect(getSessionTokenFromCookies()).resolves.toBeNull();
  });
});
