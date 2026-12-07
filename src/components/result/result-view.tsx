import Link from "next/link";
import { AdviceFeedback } from "@/components/result/advice-feedback";
import { RESULT_TEXTS } from "@/content/result";
import type { PersonalResultView } from "@/core/result/types";
import type { TrafficColor } from "@/core/scoring/types";

const colorCardStyles: Record<TrafficColor, string> = {
  GREEN: "border-status-green/30 bg-status-green/10",
  YELLOW: "border-status-yellow/30 bg-status-yellow/10",
  RED: "border-status-red/30 bg-status-red/10",
};

const colorBadgeStyles: Record<TrafficColor, string> = {
  GREEN: "bg-status-green/15 text-status-green",
  YELLOW: "bg-status-yellow/15 text-status-yellow",
  RED: "bg-status-red/15 text-status-red",
};

const colorMarks: Record<TrafficColor, string> = {
  GREEN: "✓",
  YELLOW: "–",
  RED: "!",
};

function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function ResultView({ view }: { view: PersonalResultView }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{RESULT_TEXTS.eyebrow}</p>
        <h1 className="text-4xl">{RESULT_TEXTS.title}</h1>
        <p className="text-sm text-brand-indigo/70">
          {view.isLeaderSelf ? RESULT_TEXTS.leaderHint : RESULT_TEXTS.memberHint}
        </p>
      </header>

      <section
        aria-labelledby="personal-color"
        className={`rounded-lg border p-5 ${colorCardStyles[view.personalColor]}`}
      >
        <h2 id="personal-color" className="flex items-center gap-2 text-xl">
          <span aria-hidden="true" className="text-2xl">
            {colorMarks[view.personalColor]}
          </span>
          Личный цвет: {view.personalColorLabel}
        </h2>
        <p className="mt-2 text-base text-brand-indigo/80">
          Средний балл по «Я и задачи» и «Я и команда»:{" "}
          {view.personalRawScore.toFixed(2)} из 5.
        </p>
        <p className="mt-2 text-sm text-brand-indigo/70">{RESULT_TEXTS.colorDisclaimer}</p>
      </section>

      <section aria-labelledby="directions" className="flex flex-col gap-4">
        <h2 id="directions" className="text-2xl">
          {RESULT_TEXTS.directionsTitle}
        </h2>

        {view.directions.map((direction) => (
          <article
            key={direction.direction}
            className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg">{direction.directionLabel}</h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${colorBadgeStyles[direction.color]}`}
              >
                <span aria-hidden="true">{colorMarks[direction.color]}</span>
                {direction.colorLabel}
              </span>
            </div>
            <p className="mt-2 text-sm text-brand-indigo/70">
              Балл {direction.rawScore.toFixed(2)} из 5 · {direction.normalized}%
            </p>
            <p className="mt-3 text-base text-brand-indigo/80">
              {direction.interpretation}
            </p>
          </article>
        ))}
      </section>

      {view.recommendations.length > 0 ? (
        <section aria-labelledby="recommendations" className="flex flex-col gap-3">
          <h2 id="recommendations" className="text-2xl">
            {RESULT_TEXTS.adviceTitle}
          </h2>
          <p className="text-sm text-brand-indigo/70">{RESULT_TEXTS.adviceIntro}</p>

          <ol className="flex flex-col gap-3">
            {view.recommendations.map((item, index) => (
              <li
                key={item.id}
                className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
              >
                <p className="text-sm text-brand-indigo/60">
                  {index + 1}. {item.directionLabel}
                </p>
                <p className="mt-2 text-base text-brand-indigo/80">{item.text}</p>
                <AdviceFeedback recommendation={item} />
              </li>
            ))}
          </ol>
        </section>
      ) : view.advice.length > 0 ? (
        <section aria-labelledby="advice" className="flex flex-col gap-3">
          <h2 id="advice" className="text-2xl">
            {RESULT_TEXTS.adviceTitle}
          </h2>
          <p className="text-sm text-brand-indigo/70">{RESULT_TEXTS.adviceIntro}</p>

          <ol className="flex flex-col gap-3">
            {view.advice.map((advice, index) => (
              <li
                key={advice.practiceId}
                className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
              >
                <p className="text-sm text-brand-indigo/60">
                  {index + 1}. {advice.directionLabel}
                </p>
                <h3 className="mt-1 text-lg">{advice.title}</h3>
                <p className="mt-2 text-base text-brand-indigo/80">{advice.summary}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {view.helpRequired ? (
        <section
          aria-labelledby="help"
          className="rounded-lg border border-status-red/30 bg-status-red/10 p-5"
        >
          <h2 id="help" className="text-xl text-status-red">
            {RESULT_TEXTS.helpTitle}
          </h2>
          <p className="mt-2 text-base text-brand-indigo/80">{RESULT_TEXTS.helpIntro}</p>

          <ul className="mt-4 flex flex-col gap-3">
            {view.helpContacts.map((contact) => (
              <li key={contact.phone} className="rounded-md bg-brand-surface p-4">
                <p className="text-base font-medium">{contact.name}</p>
                <a
                  href={phoneHref(contact.phone)}
                  className="mt-1 inline-flex min-h-11 items-center text-lg underline"
                >
                  {contact.phone}
                </a>
                <p className="mt-1 text-sm text-brand-indigo/70">{contact.description}</p>
                <p className="mt-1 text-xs text-brand-indigo/60">
                  Источник: {contact.sourceUrl}, проверено {contact.checkedAt}
                  {contact.needsVerification ? ", требует проверки перед пилотом" : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="flex flex-col gap-3">
        <Link
          href="/help"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
        >
          {RESULT_TEXTS.helpCta}
        </Link>
        <Link
          href="/survey"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
        >
          {RESULT_TEXTS.surveyCta}
        </Link>
        <Link
          href="/profile"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
        >
          {RESULT_TEXTS.profileCta}
        </Link>
      </footer>
    </main>
  );
}
