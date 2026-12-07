"use client";

import { useActionState } from "react";
import { BrandIcon } from "@/components/brand/brand-image";
import { requestCodeAction } from "../actions";
import { initialAuthState } from "../auth-state";

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(requestCodeAction, initialAuthState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="email">
        Рабочая почта
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="name@company.ru"
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-3 text-base font-normal outline-none focus:border-brand-indigo"
        />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
      >
        <BrandIcon name="mail" size={20} />
        {isPending ? "Отправляем код…" : "Получить код"}
      </button>

      <p className="text-sm text-brand-indigo/60">
        Пароль не нужен. Пришлём шестизначный код, он действует 10 минут.
      </p>
    </form>
  );
}
