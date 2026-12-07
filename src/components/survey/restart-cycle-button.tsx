"use client";

import { useActionState } from "react";
import { initialStartCycleActionState } from "@/server/survey/action-state";
import { restartCycleAction } from "@/server/survey/actions";

/**
 * Перезапуск опроса: закрывает текущий цикл и сразу запускает новый со всеми
 * текущими участниками (включая тех, кто присоединился позже).
 */
export function RestartCycleButton() {
  const [state, action, isPending] = useActionState(
    restartCycleAction,
    initialStartCycleActionState,
  );

  return (
    <div className="flex flex-col gap-2">
      <form action={action}>
        <input type="hidden" name="confirm" value="1" />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo transition-colors hover:bg-brand-indigo/5 disabled:opacity-60"
        >
          {isPending ? "Перезапускаем…" : "Завершить и начать новый опрос"}
        </button>
      </form>

      {state.success ? (
        <p className="text-sm text-status-green">{state.success}</p>
      ) : null}
      {state.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
