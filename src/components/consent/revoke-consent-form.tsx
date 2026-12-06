"use client";

import { useActionState, useState } from "react";
import { initialConsentActionState } from "@/server/consent/action-state";
import { revokeConsentAction } from "@/server/consent/actions";

/** Отзыв согласия в два нажатия: первое раскрывает последствия, второе отправляет. */
export function RevokeConsentForm() {
  const [state, formAction, isPending] = useActionState(
    revokeConsentAction,
    initialConsentActionState,
  );
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
      >
        Отозвать согласие
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-md border border-status-red/30 bg-status-red/5 p-4"
    >
      <input type="hidden" name="confirm" value="yes" />

      <p className="text-sm">
        После отзыва удалятся ответы, результаты, сигналы помощи и связка с
        псевдонимом. Вернуть их будет нельзя.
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
          {isPending ? "Отзываем…" : "Да, отозвать"}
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
