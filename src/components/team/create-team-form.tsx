"use client";

import { useActionState } from "react";
import { BrandAvatar } from "@/components/brand/brand-image";
import { themeAvatar } from "@/core/team/alias-icons";
import { initialTeamActionState } from "@/server/team/action-state";
import { createTeamAction } from "@/server/team/actions";

export interface AliasThemeOption {
  id: string;
  title: string;
  labels: string[];
}

export function CreateTeamForm({ themes }: { themes: AliasThemeOption[] }) {
  const [state, formAction, isPending] = useActionState(
    createTeamAction,
    initialTeamActionState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="name">
        Название команды
        <input
          id="name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={60}
          placeholder="Например, продуктовая команда"
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-3 text-base font-normal outline-none focus:border-brand-indigo"
        />
      </label>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium">Набор псевдонимов</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {themes.map((theme, index) => (
            <label
              key={theme.id}
              className="flex cursor-pointer flex-col gap-2 rounded-2xl border border-brand-indigo/20 bg-brand-surface p-4 transition-colors hover:border-brand-indigo/40 has-[:checked]:border-brand-indigo has-[:checked]:bg-brand-indigo/5"
            >
              <input
                type="radio"
                name="aliasThemeId"
                value={theme.id}
                defaultChecked={index === 0}
                required
                className="sr-only"
              />
              <BrandAvatar
                kind={themeAvatar(theme.title).kind}
                name={themeAvatar(theme.title).name}
                size={64}
              />
              <span className="text-base font-medium">{theme.title}</span>
              <span className="text-sm text-brand-indigo/70">
                {theme.labels.slice(0, 3).join(", ")}…
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="frequency">
        Как часто спрашивать команду
        <select
          id="frequency"
          name="frequency"
          defaultValue="MONTH"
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

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
      >
        {isPending ? "Создаём команду…" : "Создать команду"}
      </button>

      <p className="text-sm text-brand-indigo/60">
        После создания ты получишь ссылку-приглашение. Первый опрос станет доступен,
        когда приглашение примет хотя бы один человек.
      </p>
    </form>
  );
}
