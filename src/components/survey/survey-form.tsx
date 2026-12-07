"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { ANSWER_SCALE_VALUES, type SurveyState } from "@/core/survey/types";
import {
  initialSubmitSurveyActionState,
  type SubmitSurveyActionState,
} from "@/server/survey/action-state";
import { saveAnswerAction, submitSurveyAction } from "@/server/survey/actions";

type SaveStatus = "idle" | "saving" | "saved" | "error";

const scaleLabels: Record<number, string> = {
  1: "Совсем нет",
  2: "Скорее нет",
  3: "Иногда",
  4: "Скорее да",
  5: "Полностью да",
};

export function SurveyForm({ state }: { state: SurveyState }) {
  const total = state.questions.length;
  const initialIndex =
    state.currentIndex ?? (total > 0 ? total - 1 : 0);

  const [answers, setAnswers] = useState<Record<string, number>>(() =>
    Object.fromEntries(state.answers.map((answer) => [answer.questionId, answer.value])),
  );
  const [index, setIndex] = useState(initialIndex);
  const [showSubmit, setShowSubmit] = useState(state.progress.complete);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const requestRef = useRef(0);
  const [submitState, submitAction, isSubmitting] = useActionState<
    SubmitSurveyActionState,
    FormData
  >(submitSurveyAction, initialSubmitSurveyActionState);

  const submitted = state.status === "SUBMITTED";
  const windowOpen = state.windowOpen;
  const readOnly = submitted || !windowOpen;
  const question = state.questions[index];
  const answeredCount = state.questions.filter(
    (item) => answers[item.id] !== undefined,
  ).length;
  const percent = total === 0 ? 0 : Math.round((answeredCount / total) * 100);
  const currentValue = question ? answers[question.id] : undefined;
  const isLast = index >= total - 1;

  function selectValue(value: number) {
    if (!question || readOnly) return;

    const questionId = question.id;
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
    setSaveStatus("saving");
    setSaveError(null);

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    saveAnswerAction({ cycleId: state.cycleId, questionId, value })
      .then((result) => {
        if (requestRef.current !== requestId) return;

        if (result.ok) {
          setSaveStatus("saved");
        } else {
          setSaveStatus("error");
          setSaveError(result.error);
        }
      })
      .catch(() => {
        if (requestRef.current !== requestId) return;
        setSaveStatus("error");
        setSaveError("Не удалось сохранить ответ. Проверь связь и попробуй ещё раз.");
      });
  }

  function goBack() {
    setShowSubmit(false);
    setIndex((current) => Math.max(0, current - 1));
  }

  function goNext() {
    if (isLast) {
      setShowSubmit(true);
      return;
    }

    setIndex((current) => Math.min(total - 1, current + 1));
  }

  if (submitted) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">Экран 3 · Опрос</p>
          <h1 className="text-4xl">Ответы отправлены</h1>
        </header>

        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">
            Спасибо. Ответы сохранены, баллы посчитаны на сервере. Результат появится в
            разделе «Мой результат».
          </p>
          {state.totalSeconds !== null ? (
            <p className="mt-2 text-sm text-brand-indigo/60">
              Время прохождения: {Math.max(1, Math.round(state.totalSeconds / 60))} мин.
            </p>
          ) : null}
          <Link href="/result" className="mt-4 inline-block text-base underline">
            Перейти к результату
          </Link>
        </section>
      </main>
    );
  }

  if (!windowOpen) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">Экран 3 · Опрос</p>
          <h1 className="text-4xl">Окно опроса закрыто</h1>
        </header>

        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">
            Ответы принимались 3 рабочих дня. Сейчас отправка недоступна, но сохранённые
            ответы останутся в истории.
          </p>
          <Link href="/profile" className="mt-4 inline-block text-base underline">
            Вернуться в профиль
          </Link>
        </section>
      </main>
    );
  }

  if (!question) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <h1 className="text-4xl">Вопросы не найдены</h1>
        <p className="text-base text-brand-indigo/80">
          Похоже, шаблон опроса не заполнен. Сообщи руководителю.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-3">
        <p className="text-sm text-brand-indigo/60">
          {state.isLeaderSelf ? "Анкета руководителя" : "Пульс-опрос"} · окно 3 рабочих дня
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-sm text-brand-indigo/70">
            <span>
              Вопрос {index + 1} из {total}
            </span>
            <span>Отвечено {answeredCount} из {total}</span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-brand-indigo/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Прогресс опроса"
          >
            <div
              className="h-full rounded-full bg-brand-blue transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </header>

      {showSubmit ? (
        <section className="flex flex-col gap-4 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-xl">
            {answeredCount === total
              ? "Всё готово к отправке"
              : `Осталось ответить: ${total - answeredCount}`}
          </h2>
          <p className="text-base text-brand-indigo/80">
            После отправки изменить ответы будет нельзя. Баллы считаются на сервере, в
            логи ответы не попадают.
          </p>

          {answeredCount === total ? (
            <form action={submitAction} className="flex flex-col gap-3">
              <input type="hidden" name="cycleId" value={state.cycleId} />
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-11 w-full rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
              >
                {isSubmitting ? "Отправляем…" : "Отправить ответы"}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowSubmit(false)}
              className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
            >
              Вернуться к вопросам
            </button>
          )}

          {submitState.error ? (
            <p
              role="alert"
              className="rounded-md bg-status-red/10 px-3 py-2 text-sm text-status-red"
            >
              {submitState.error}
            </p>
          ) : null}

          <button
            type="button"
            onClick={goBack}
            className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
          >
            Назад
          </button>
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-5 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-xl leading-snug">{question.text}</h2>

            <div
              className="grid grid-cols-5 gap-2"
              role="group"
              aria-label="Оценка от 1 до 5"
            >
              {ANSWER_SCALE_VALUES.map((value) => {
                const selected = currentValue === value;

                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => selectValue(value)}
                    aria-pressed={selected}
                    aria-label={`${value} — ${scaleLabels[value]}`}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-md border px-1 py-2 text-base font-medium transition-colors ${
                      selected
                        ? "border-brand-indigo bg-brand-indigo text-brand-surface"
                        : "border-brand-indigo/20 bg-brand-surface text-brand-indigo"
                    }`}
                  >
                    <span className="text-lg">{value}</span>
                    <span className="mt-1 text-[11px] leading-tight opacity-80">
                      {scaleLabels[value]}
                    </span>
                  </button>
                );
              })}
            </div>

            <p aria-live="polite" className="min-h-5 text-sm">
              {saveStatus === "saving" ? (
                <span className="text-brand-indigo/60">Сохраняем…</span>
              ) : null}
              {saveStatus === "saved" ? (
                <span className="text-status-green">Ответ сохранён</span>
              ) : null}
              {saveStatus === "error" && saveError ? (
                <span className="text-status-red">{saveError}</span>
              ) : null}
            </p>
          </section>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={goNext}
              disabled={currentValue === undefined}
              className="min-h-11 w-full rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface disabled:opacity-60"
            >
              {isLast ? "К отправке" : "Дальше"}
            </button>

            <button
              type="button"
              onClick={goBack}
              disabled={index === 0}
              className="min-h-11 w-full rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo disabled:opacity-40"
            >
              Назад
            </button>
          </div>

          <p className="text-sm text-brand-indigo/60">
            Ответы сохраняются автоматически. Можно закрыть страницу и продолжить с этого
            же вопроса.
          </p>
        </>
      )}
    </main>
  );
}
