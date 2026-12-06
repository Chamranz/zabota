"use client";

import { useState, useTransition } from "react";
import { LEADER_TEXTS } from "@/content/leader";
import type { LeaderStepView } from "@/core/access/leader-view";
import {
  setLeaderStepFeedbackAction,
  toggleLeaderStepDoneAction,
} from "@/server/leader/actions";

type FeedbackValue = "USEFUL" | "NOT_USEFUL";

const buttonStyles =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-2 text-sm font-medium text-brand-indigo disabled:opacity-60";
const activeButtonStyles =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo bg-brand-indigo px-4 py-2 text-sm font-medium text-brand-surface disabled:opacity-60";

/**
 * Три шага на неделю (экран 8). Отметки «сделал» и «полезно/нет» сохраняются
 * на сервере. Каждый шаг оценивается независимо, отметку можно снять.
 */
export function LeaderSteps({ steps }: { steps: LeaderStepView[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, index) => (
        <LeaderStepItem key={step.id} step={step} index={index} />
      ))}
    </ol>
  );
}

function LeaderStepItem({ step, index }: { step: LeaderStepView; index: number }) {
  const [done, setDone] = useState(step.doneAt !== null);
  const [feedback, setFeedback] = useState<FeedbackValue | null>(step.feedback);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggleDone() {
    if (pending) return;

    setError(null);
    startTransition(async () => {
      const result = await toggleLeaderStepDoneAction({ stepId: step.id });

      if (result.ok) {
        setDone((prev) => !prev);
      } else {
        setError(result.error ?? LEADER_TEXTS.stepFeedbackError);
      }
    });
  }

  function sendFeedback(value: FeedbackValue) {
    if (pending) return;

    setError(null);
    startTransition(async () => {
      const result = await setLeaderStepFeedbackAction({ stepId: step.id, feedback: value });

      if (result.ok) {
        setFeedback(value);
      } else {
        setError(result.error ?? LEADER_TEXTS.stepFeedbackError);
      }
    });
  }

  return (
    <li className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
      <p className="text-sm text-brand-indigo/60">
        {index + 1}. {step.directionLabel}
      </p>
      <p className="mt-2 text-base text-brand-indigo/80">{step.text}</p>

      <div className="mt-4">
        <button
          type="button"
          onClick={toggleDone}
          disabled={pending}
          aria-pressed={done}
          className={done ? activeButtonStyles : buttonStyles}
        >
          {done ? LEADER_TEXTS.stepDoneMarked : LEADER_TEXTS.stepDone}
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{LEADER_TEXTS.stepFeedbackPrompt}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => sendFeedback("USEFUL")}
            disabled={pending}
            aria-pressed={feedback === "USEFUL"}
            className={feedback === "USEFUL" ? activeButtonStyles : buttonStyles}
          >
            {LEADER_TEXTS.stepUseful}
          </button>
          <button
            type="button"
            onClick={() => sendFeedback("NOT_USEFUL")}
            disabled={pending}
            aria-pressed={feedback === "NOT_USEFUL"}
            className={feedback === "NOT_USEFUL" ? activeButtonStyles : buttonStyles}
          >
            {LEADER_TEXTS.stepNotUseful}
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-status-red">
          {error}
        </p>
      ) : null}
    </li>
  );
}
