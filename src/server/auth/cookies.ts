import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, SESSION_TTL_DAYS } from "@/core/auth/token";
import { isProduction } from "../env";

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();

  store.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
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
