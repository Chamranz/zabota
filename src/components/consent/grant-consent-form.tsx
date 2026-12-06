"use client";

import { useActionState } from "react";
import { initialConsentActionState } from "@/server/consent/action-state";
import { grantConsentAction } from "@/server/consent/actions";

export function GrantConsentForm({ docVersion }: { docVersion: string }) {
  const [state, formAction, isPending] = useActionState(
    grantConsentAction,
    initialConsentActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="docVersion" value={docVersion} />

      {state.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
      >
        {isPending ? "Сохраняем…" : "Согласен"}
      </button>

      <p className="text-sm text-brand-indigo/60">
        Нажимая «Согласен», ты подтверждаешь согласие на обработку данных по этой
        редакции. Отозвать его можно в любой момент в профиле.
      </p>
    </form>
  );
}
