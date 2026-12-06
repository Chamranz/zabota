"use client";

import { useActionState, useState } from "react";
import { initialConsentActionState } from "@/server/consent/action-state";
import { deleteAccountAction } from "@/server/consent/actions";

/** Удаление аккаунта в два нажатия с явным предупреждением. */
export function DeleteAccountForm() {
  const [state, formAction, isPending] = useActionState(
    deleteAccountAction,
    initialConsentActionState,
  );
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="min-h-11 rounded-md border border-status-red/30 bg-brand-surface px-5 py-3 text-base font-medium text-status-red"
      >
        Удалить аккаунт
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-md border border-status-red/30 bg-status-red/5 p-4"
    >
      <input type="hidden" name="confirm" value="delete" />

      <p className="text-sm">
        Аккаунт, сессии и персональные данные будут удалены, почта анонимизируется.
        Войти в этот аккаунт больше не получится.
      </p>

      {state.error ? (
        <p role="alert" className="text-sm text-status-red">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 rounded-md bg-status-red px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
        >
          {isPending ? "Удаляем…" : "Да, удалить аккаунт"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={isPending}
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
        >
          Отмена
        </button>
      </div>
    </form>
  );
}
