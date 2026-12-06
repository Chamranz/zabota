"use client";

import { useActionState } from "react";
import { initialTeamActionState } from "@/server/team/action-state";
import { updateTeamSettingsAction } from "@/server/team/actions";

export function TeamSettingsForm({
  name,
  frequency,
}: {
  name: string;
  frequency: "WEEK" | "BIWEEK" | "MONTH";
}) {
  const [state, formAction, isPending] = useActionState(
    updateTeamSettingsAction,
    initialTeamActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="team-name">
        Название команды
        <input
          id="team-name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={60}
          defaultValue={name}
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-3 text-base font-normal outline-none focus:border-brand-indigo"
        />
      </label>

      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="team-frequency">
        Частота опроса
        <select
          id="team-frequency"
          name="frequency"
          defaultValue={frequency}
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-3 text-base font-normal outline-none focus:border-brand-indigo"
        >
          <option value="WEEK">Раз в неделю</option>
          <option value="BIWEEK">Раз в две недели</option>
          <option value="MONTH">Раз в месяц</option>
        </select>
      </label>

      {state.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p className="rounded-md bg-status-green/10 px-3 py-2 text-sm text-status-green">
          {state.success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
      >
        {isPending ? "Сохраняем…" : "Сохранить настройки"}
      </button>
    </form>
  );
}
