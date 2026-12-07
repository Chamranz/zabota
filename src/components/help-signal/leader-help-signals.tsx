"use client";

import { useState, useTransition } from "react";
import { HELP_CONVERSATION_SCENARIO, HELP_SIGNAL_TEXTS } from "@/content/help-signal";
import type { LeaderHelpSignalView } from "@/core/help-signal/types";
import { acknowledgeHelpSignalAction } from "@/server/help-signal/actions";

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Moscow",
});

/**
 * Секция «Запросы помощи» в кабинете руководителя.
 * Показывает сценарий первого разговора и активные сигналы под псевдонимами;
 * имя видно только там, где сотрудник сам его открыл.
 */
export function LeaderHelpSignals({ signals }: { signals: LeaderHelpSignalView[] }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md border border-brand-indigo/10 p-4">
        <h3 className="text-base font-medium">{HELP_SIGNAL_TEXTS.leader.scenarioTitle}</h3>
        <p className="mt-1 text-sm text-brand-indigo/70">
          {HELP_SIGNAL_TEXTS.leader.scenarioHint}
        </p>
        <ol className="mt-3 flex flex-col gap-3">
          {HELP_CONVERSATION_SCENARIO.map((step, index) => (
            <li key={step.title}>
              <p className="text-sm font-medium">
                {index + 1}. {step.title}
              </p>
              <p className="text-sm text-brand-indigo/80">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>

      <ul className="flex flex-col gap-3">
        {signals.map((signal) => (
          <LeaderHelpSignalItem key={signal.id} signal={signal} />
        ))}
      </ul>
    </div>
  );
}

function LeaderHelpSignalItem({ signal }: { signal: LeaderHelpSignalView }) {
  const [acknowledged, setAcknowledged] = useState(signal.status === "ACKNOWLEDGED");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function acknowledge() {
    if (pending || acknowledged) return;

    setError(null);
    startTransition(async () => {
      const result = await acknowledgeHelpSignalAction({ signalId: signal.id });

      if (result.ok) {
        setAcknowledged(true);
      } else {
        setError(result.error ?? HELP_SIGNAL_TEXTS.formError);
      }
    });
  }

  return (
    <li className="rounded-lg border border-brand-indigo/10 bg-brand-surface p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-base font-medium">{signal.aliasLabel}</p>
        <span className="rounded-full bg-brand-indigo/10 px-3 py-1 text-sm text-brand-indigo">
          {acknowledged
            ? HELP_SIGNAL_TEXTS.leader.acknowledgedBadge
            : HELP_SIGNAL_TEXTS.leader.newBadge}
        </span>
      </div>

      {signal.displayName ? (
        <p className="mt-1 text-sm text-brand-indigo/80">
          {HELP_SIGNAL_TEXTS.leader.namePrefix}: {signal.displayName}
        </p>
      ) : null}

      {signal.reasonLabel ? (
        <p className="mt-1 text-sm text-brand-indigo/70">
          {HELP_SIGNAL_TEXTS.leader.reasonPrefix}: {signal.reasonLabel}
        </p>
      ) : null}

      <p className="mt-1 text-sm text-brand-indigo/60">
        {dateTimeFormatter.format(signal.createdAt)} (МСК)
      </p>

      {acknowledged ? (
        <p role="status" className="mt-3 text-sm text-status-green">
          {HELP_SIGNAL_TEXTS.leader.acknowledgedBadge}
        </p>
      ) : (
        <button
          type="button"
          onClick={acknowledge}
          disabled={pending}
          className="mt-3 inline-flex min-h-11 items-center justify-center rounded-md bg-brand-indigo px-5 py-2 text-sm font-medium text-brand-surface disabled:opacity-60"
        >
          {HELP_SIGNAL_TEXTS.leader.acknowledge}
        </button>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-sm text-status-red">
          {error}
        </p>
      ) : null}
    </li>
  );
}
