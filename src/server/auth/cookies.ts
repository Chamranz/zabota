import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, sessionCookieMaxAgeSeconds } from "@/core/auth/token";
import { isProduction } from "../env";

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
}

/**
 * Атрибуты сессионной куки: httpOnly, sameSite lax, secure в проде и долгий
 * maxAge (до абсолютного потолка сессии). Реальный срок проверяет БД.
 */
export function sessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: sessionCookieMaxAgeSeconds(),
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();

  store.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    ...sessionCookieOptions(),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}
