"use client";

import { useState, useTransition } from "react";
import { INSTRUMENT_TEXTS } from "@/content/instruments/texts";
import { setInstrumentShareAction } from "@/server/instruments/actions";

/**
 * Переключатель «показать руководителю». Доступен только для методик с
 * видимостью SELF_OR_SHARED; сервис повторно проверяет это на сервере.
 */
export function ShareToggle({
  instrumentKey,
  initialShared,
}: {
  instrumentKey: string;
  initialShared: boolean;
}) {
  const [shared, setShared] = useState(initialShared);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !shared;
    setError(null);

    startTransition(async () => {
      const result = await setInstrumentShareAction({
        instrumentKey,
        sharedWithLeader: next,
      });

      if (result.ok) {
        setShared(next);
      } else {
        setError(result.error ?? INSTRUMENT_TEXTS.shareError);
      }
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
      <h2 className="text-xl">{INSTRUMENT_TEXTS.shareTitle}</h2>
      <p className="text-base text-brand-indigo/80">{INSTRUMENT_TEXTS.shareDescription}</p>

      <p className="text-sm font-medium text-brand-indigo">
        {shared ? INSTRUMENT_TEXTS.shareEnabled : INSTRUMENT_TEXTS.shareDisabled}
      </p>

      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={shared}
        className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
      >
        {shared ? INSTRUMENT_TEXTS.shareOff : INSTRUMENT_TEXTS.shareOn}
      </button>

      {error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {error}
        </p>
      ) : null}
    </section>
  );
}
