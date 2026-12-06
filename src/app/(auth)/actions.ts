"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { clearSessionCookie, getSessionTokenFromCookies, setSessionCookie } from "@/server/auth/cookies";
import { requestLoginCode, revokeSession, verifyLoginCode } from "@/server/auth/service";
import type { AuthFormState } from "./auth-state";

const emailForm = z.object({
  email: z.string().trim().email("Проверь адрес почты"),
});

const verifyForm = z.object({
  email: z.string().trim().email("Проверь адрес почты"),
  code: z.string().trim().regex(/^\d{6}$/, "Код состоит из шести цифр"),
});

export async function requestCodeAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailForm.safeParse({ email: formData.get("email") });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверь адрес почты" };
  }

  const result = await requestLoginCode(parsed.data.email);

  if (result.status === "RATE_LIMITED") {
    return { error: "Слишком много попыток. Попробуй снова через 15 минут." };
  }

  if (result.status === "INVALID_EMAIL") {
    return { error: "Проверь адрес почты" };
  }

  redirect(`/login/verify?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function verifyCodeAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = verifyForm.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверь код" };
  }

  const result = await verifyLoginCode(parsed.data.email, parsed.data.code);

  switch (result.status) {
    case "OK":
      await setSessionCookie(result.token);
      redirect("/profile");
    case "INVALID":
      return { error: "Код не подошёл. Проверь цифры." };
    case "EXPIRED":
      return { error: "Код истёк. Запроси новый." };
    case "TOO_MANY_ATTEMPTS":
      return { error: "Слишком много попыток. Запроси новый код." };
    case "NO_CODE":
      return { error: "Кода нет или он уже использован. Запроси новый." };
    case "INVALID_EMAIL":
      return { error: "Проверь адрес почты" };
  }
}

export async function logoutAction(): Promise<void> {
  const token = await getSessionTokenFromCookies();

  if (token) {
    await revokeSession(token);
  }

  await clearSessionCookie();
  redirect("/login");
}
