"use client";

import { useActionState, useState } from "react";
import { initialTeamActionState } from "@/server/team/action-state";
import { leaveTeamAction } from "@/server/team/actions";

/**
 * Выход из команды в два нажатия: первое раскрывает последствия, второе
 * отправляет. Доступно сотруднику; руководителю не показывается.
 */
export function LeaveTeamForm() {
  const [state, formAction, isPending] = useActionState(
    leaveTeamAction,
    initialTeamActionState,
  );
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
      >
        Покинуть команду
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-md border border-status-yellow/30 bg-status-yellow/5 p-4"
    >
      <p className="text-sm">
        Ты выйдешь из команды: псевдоним освободится, а руководитель перестанет видеть
        твой состав и открытые профили. Чтобы вступить в новую команду, открой новую
        ссылку-приглашение.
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
          {isPending ? "Выходим…" : "Да, покинуть"}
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
