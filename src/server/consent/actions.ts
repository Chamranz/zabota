"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CONSENT_VERSION } from "@/content/consent";
import { getCurrentUser } from "../auth/current-user";
import { clearSessionCookie } from "../auth/cookies";
import { ensureAliasForUser } from "../team/service";
import type { ConsentActionState } from "./action-state";
import { deleteAccount, grantConsent, revokeConsent } from "./service";

const grantSchema = z.object({
  docVersion: z.string().min(1),
});

const confirmSchema = z.object({
  confirm: z.literal("yes"),
});

const deleteSchema = z.object({
  confirm: z.literal("delete"),
});

async function getRequestMeta(): Promise<{ ip: string | null; userAgent: string | null }> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? store.get("x-real-ip") ?? null;

  return { ip, userAgent: store.get("user-agent") };
}

export async function grantConsentAction(
  _prevState: ConsentActionState,
  formData: FormData,
): Promise<ConsentActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/consent");
  }

  const parsed = grantSchema.safeParse({ docVersion: formData.get("docVersion") });

  if (!parsed.success) {
    return { error: "Не удалось определить версию согласия. Обнови страницу." };
  }

  if (parsed.data.docVersion !== CONSENT_VERSION) {
    return { error: "Текст согласия обновился. Обнови страницу и прочитай новую редакцию." };
  }

  await grantConsent(user.id, await getRequestMeta());
  await ensureAliasForUser(user.id);

  revalidatePath("/profile");
  revalidatePath("/consent");
  redirect("/profile?consent=granted");
}

export async function revokeConsentAction(
  _prevState: ConsentActionState,
  formData: FormData,
): Promise<ConsentActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const parsed = confirmSchema.safeParse({ confirm: formData.get("confirm") });

  if (!parsed.success) {
    return { error: "Подтверди отзыв согласия." };
  }

  await revokeConsent(user.id);

  revalidatePath("/profile");
  revalidatePath("/consent");
  redirect("/consent?revoked=1");
}

export async function deleteAccountAction(
  _prevState: ConsentActionState,
  formData: FormData,
): Promise<ConsentActionState> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const parsed = deleteSchema.safeParse({ confirm: formData.get("confirm") });

  if (!parsed.success) {
    return { error: "Подтверди удаление аккаунта." };
  }

  await deleteAccount(user.id);
  await clearSessionCookie();

  revalidatePath("/");
  redirect("/?account=deleted");
}
