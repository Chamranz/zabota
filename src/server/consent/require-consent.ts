import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { getCurrentUser } from "../auth/current-user";
import { getConsentState, type ConsentState } from "./service";

export interface ConsentGateResult {
  user: User;
  state: ConsentState;
}

/**
 * Серверная проверка согласия. Middleware отвечает только за вход:
 * для проверки согласия нужна БД, поэтому она живёт здесь.
 */
export async function requireActiveConsent(): Promise<ConsentGateResult> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/consent");
  }

  const state = await getConsentState(user.id);

  if (!state.access.allowed) {
    redirect("/consent");
  }

  return { user, state };
}
