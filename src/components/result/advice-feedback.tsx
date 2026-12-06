"use client";

import { useState, useTransition } from "react";
import { RESULT_TEXTS } from "@/content/result";
import type { ResultRecommendationView } from "@/core/result/types";
import { setRecommendationFeedbackAction } from "@/server/result/actions";

type FeedbackValue = "USEFUL" | "NOT_USEFUL";

const buttonStyles =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo/20 bg-brand-surface px-4 py-2 text-sm font-medium text-brand-indigo disabled:opacity-60";

/**
 * Оценка отдельного совета «Полезно / Не очень».
 * Каждая рекомендация оценивается независимо; результат пишется в её feedback.
 */
export function AdviceFeedback({
  recommendation,
}: {
  recommendation: ResultRecommendationView;
}) {
  const [feedback, setFeedback] = useState<FeedbackValue | null>(recommendation.feedback);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send(value: FeedbackValue) {
    if (pending) return;

    setError(null);
    startTransition(async () => {
      const result = await setRecommendationFeedbackAction({
        recommendationId: recommendation.id,
        feedback: value,
      });

      if (result.ok) {
        setFeedback(value);
      } else {
        setError(result.error ?? RESULT_TEXTS.feedbackError);
      }
    });
  }

  if (feedback) {
    return (
      <p role="status" className="mt-3 text-sm text-brand-indigo/70">
        {RESULT_TEXTS.feedbackThanks}
      </p>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <p className="text-sm text-brand-indigo/60">{RESULT_TEXTS.feedbackPrompt}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => send("USEFUL")}
          disabled={pending}
          className={buttonStyles}
        >
          {RESULT_TEXTS.feedbackUseful}
        </button>
        <button
          type="button"
          onClick={() => send("NOT_USEFUL")}
          disabled={pending}
          className={buttonStyles}
        >
          {RESULT_TEXTS.feedbackNotUseful}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-status-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}
