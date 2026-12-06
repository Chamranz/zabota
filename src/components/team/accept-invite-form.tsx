"use client";

import { useActionState } from "react";
import { initialTeamActionState } from "@/server/team/action-state";
import { acceptInviteAction } from "@/server/team/actions";

export function AcceptInviteForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState(
    acceptInviteAction,
    initialTeamActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />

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
        {isPending ? "Принимаем приглашение…" : "Принять приглашение"}
      </button>

      <p className="text-sm text-brand-indigo/60">
        После принятия тебе назначится постоянный псевдоним. Связка «имя ↔ псевдоним»
        хранится зашифрованной и руководителю не показывается.
      </p>
    </form>
  );
}
