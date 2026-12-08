import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberRecommendations } from "@/components/instruments/member-recommendations";
import { ShareToggle } from "@/components/instruments/share-toggle";
import { INSTRUMENT_TEXTS } from "@/content/instruments/texts";
import { getCurrentUser } from "@/server/auth/current-user";
import { getInstrumentResult } from "@/server/instruments/service";

export const metadata: Metadata = {
  title: "Результат теста",
};

export default async function InstrumentResultPage({
  params,
}: {
  params: Promise<{ instrumentKey: string }>;
}) {
  const { instrumentKey } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/tests/${instrumentKey}/result`)}`);
  }

  const result = await getInstrumentResult(user.id, instrumentKey);

  if (!result.ok) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">{INSTRUMENT_TEXTS.resultEyebrow}</p>
          <h1 className="text-4xl">{INSTRUMENT_TEXTS.resultEmptyTitle}</h1>
        </header>
        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">
            {result.code === "NO_RESULT"
              ? INSTRUMENT_TEXTS.resultEmptyDescription
              : result.message}
          </p>
          <Link href="/tests" className="mt-4 inline-block text-base underline">
            {INSTRUMENT_TEXTS.resultEmptyCta}
          </Link>
        </section>
      </main>
    );
  }

  const view = result.data;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{INSTRUMENT_TEXTS.resultEyebrow}</p>
        <h1 className="text-4xl">{view.title}</h1>
        <p className="text-base text-brand-indigo/80">{INSTRUMENT_TEXTS.resultDisclaimer}</p>
      </header>

      <section className="flex flex-col gap-4 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">{INSTRUMENT_TEXTS.resultAxisTitle}</h2>

        <ul className="flex flex-col gap-4">
          {view.axes.map((axis) => (
            <li key={axis.axis} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base font-medium text-brand-indigo">{axis.label}</span>
                <span className="text-sm text-brand-indigo/60">
                  {INSTRUMENT_TEXTS.resultScoreLabel} {axis.normalized}%
                  {axis.bandLabel ? ` · ${axis.bandLabel}` : ""}
                </span>
              </div>

              <div
                className="h-2 w-full overflow-hidden rounded-full bg-brand-indigo/10"
                role="img"
                aria-label={`${axis.label}: ${axis.normalized}%`}
              >
                <div
                  className="h-full rounded-full bg-brand-blue"
                  style={{ width: `${axis.normalized}%` }}
                />
              </div>

              {axis.interpretation ? (
                <p className="text-base text-brand-indigo/80">{axis.interpretation}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {view.advice.length > 0 ? (
        <section className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-xl">{INSTRUMENT_TEXTS.resultAdviceTitle}</h2>
          <p className="text-sm text-brand-indigo/70">{INSTRUMENT_TEXTS.resultAdviceIntro}</p>
          <ul className="flex flex-col gap-3">
            {view.advice.map((item) => (
              <li
                key={`${item.axis}-${item.text.slice(0, 12)}`}
                className="flex flex-col gap-1 rounded-md border border-brand-indigo/10 px-4 py-3"
              >
                <span className="text-sm text-brand-indigo/60">{item.axisLabel}</span>
                <span className="text-base text-brand-indigo/90">{item.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <MemberRecommendations />

      {view.axes.some((axis) => axis.needsReview) ? (
        <p className="rounded-md bg-brand-lavender px-3 py-2 text-sm text-brand-indigo/70">
          {INSTRUMENT_TEXTS.resultReviewNote}
        </p>
      ) : null}

      {view.shareable ? (
        <ShareToggle instrumentKey={view.instrumentKey} initialShared={view.sharedWithLeader} />
      ) : (
        <p className="rounded-md bg-brand-surface px-3 py-2 text-sm text-brand-indigo/70 shadow-[var(--shadow-card)]">
          {INSTRUMENT_TEXTS.shareNotAvailable}
        </p>
      )}

      <Link href="/tests" className="inline-block text-base underline">
        {INSTRUMENT_TEXTS.resultBackToCatalog}
      </Link>
    </main>
  );
}
