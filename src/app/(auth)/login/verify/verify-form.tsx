"use client";

import { useActionState } from "react";
import { BrandIcon } from "@/components/brand/brand-image";
import { verifyCodeAction } from "../../actions";
import { initialAuthState } from "../../auth-state";

export function VerifyForm({ email }: { email: string }) {
  const [state, formAction, isPending] = useActionState(verifyCodeAction, initialAuthState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="email" value={email} />

      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="code">
        Код из письма
        <input
          id="code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          placeholder="000000"
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-3 text-center text-2xl tracking-[0.4em] font-normal outline-none focus:border-brand-indigo"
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
        <BrandIcon name="check" size={20} />
        {isPending ? "Проверяем…" : "Войти"}
      </button>
    </form>
  );
}
