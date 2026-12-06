"use client";

import Link from "next/link";
import { useActionState } from "react";
import { initialStartCycleActionState } from "@/server/survey/action-state";
import { startCycleAction } from "@/server/survey/actions";

export function StartCycleButton({
  ready,
  activeCycleId,
  remaining,
}: {
  ready: boolean;
  activeCycleId: string | null;
  remaining: number;
}) {
  const [state, action, isPending] = useActionState(
    startCycleAction,
    initialStartCycleActionState,
  );
  const cycleId = state.cycleId ?? activeCycleId;

  if (cycleId) {
    return (
      <div className="flex flex-col gap-3">
        <Link
          href={`/survey/${cycleId}`}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
        >
          Перейти к опросу
        </Link>
        {state.success ? (
          <p className="text-sm text-status-green">{state.success}</p>
        ) : null}
      </div>
    );
  }

  if (!ready) {
    return (
      <button
        type="button"
        disabled
        className="min-h-11 w-full rounded-md bg-brand-indigo/40 px-5 py-3 text-base font-medium text-brand-surface"
      >
        {remaining > 0
          ? `Запуск после ${remaining} принятых приглашений`
          : "Запуск недоступен"}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <form action={action}>
        <input type="hidden" name="confirm" value="1" />
        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 w-full rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
        >
          {isPending ? "Запускаем…" : "Запустить опрос"}
        </button>
      </form>

      {state.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
