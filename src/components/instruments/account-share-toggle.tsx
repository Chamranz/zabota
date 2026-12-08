"use client";

import { useState, useTransition } from "react";
import { INSTRUMENT_TEXTS } from "@/content/instruments/texts";
import { setAccountSharingAction } from "@/server/instruments/actions";

/**
 * Bulk-переключатель «открыть профиль руководителю» в профиле. Открывает или
 * закрывает сразу все методики с видимостью SELF_OR_SHARED, по которым есть
 * завершённая попытка. Если завершённых методик нет, показывает подсказку
 * «пройди тесты» вместо кнопки. Доступен только сотруднику.
 */
export function AccountShareToggle({
  total,
  shared,
  hasCompleted,
}: {
  total: number;
  shared: number;
  hasCompleted: boolean;
}) {
  const [state, setState] = useState({ total, shared, hasCompleted });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const allShared = state.total > 0 && state.shared === state.total;
  const partial = state.shared > 0 && !allShared;
  const statusLabel = allShared
    ? INSTRUMENT_TEXTS.accountShareOn
    : partial
      ? INSTRUMENT_TEXTS.accountSharePartial
      : INSTRUMENT_TEXTS.accountShareOff;

  function toggle() {
    const next = !allShared;
    setError(null);

    startTransition(async () => {
      const result = await setAccountSharingAction({ sharedWithLeader: next });

      if (result.ok) {
        setState({
          total: result.total ?? state.total,
          shared: result.shared ?? (next ? state.total : 0),
          hasCompleted: result.hasCompleted ?? state.hasCompleted,
        });
      } else {
        setError(result.error ?? INSTRUMENT_TEXTS.accountShareError);
      }
    });
  }

  return (
    <section className="animate-rise flex flex-col gap-3 rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
      <h2 className="text-xl">{INSTRUMENT_TEXTS.accountShareTitle}</h2>
      <p className="text-base text-brand-indigo/80">{INSTRUMENT_TEXTS.accountShareIntro}</p>

      {state.hasCompleted ? (
        <>
          <p className="text-sm font-medium text-brand-indigo">{statusLabel}</p>

          <ul className="flex flex-col gap-1 text-sm text-brand-indigo/80">
            <li>{INSTRUMENT_TEXTS.accountShareWhatOpens}</li>
            <li>{INSTRUMENT_TEXTS.accountShareWhatStays}</li>
            <li>{INSTRUMENT_TEXTS.accountShareHowToClose}</li>
          </ul>

          <p className="text-sm text-brand-indigo/60">
            {INSTRUMENT_TEXTS.accountShareCount}: {state.shared} из {state.total}
          </p>

          <button
            type="button"
            onClick={toggle}
            disabled={pending}
            aria-pressed={allShared}
            className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-60"
          >
            {allShared
              ? INSTRUMENT_TEXTS.accountShareCloseAll
              : INSTRUMENT_TEXTS.accountShareOpenAll}
          </button>
        </>
      ) : (
        <p className="rounded-md bg-brand-blue/15 px-4 py-3 text-sm text-brand-indigo/80">
          {INSTRUMENT_TEXTS.accountShareNoCompleted}
        </p>
      )}

      {error ? (
        <p role="alert" className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red">
          {error}
        </p>
      ) : null}
    </section>
  );
}
