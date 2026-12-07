import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { INSTRUMENT_TEXTS } from "@/content/instruments/texts";
import { getCurrentUser } from "@/server/auth/current-user";
import { getInstrumentCatalog } from "@/server/instruments/service";

export const metadata: Metadata = {
  title: "Тесты",
};

const STATUS_LABELS = {
  NOT_STARTED: INSTRUMENT_TEXTS.statusNotStarted,
  IN_PROGRESS: INSTRUMENT_TEXTS.statusInProgress,
  COMPLETED: INSTRUMENT_TEXTS.statusCompleted,
} as const;

export default async function TestsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Ftests");
  }

  const result = await getInstrumentCatalog(user.id);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{INSTRUMENT_TEXTS.catalogEyebrow}</p>
        <h1 className="text-3xl">{INSTRUMENT_TEXTS.catalogTitle}</h1>
        <p className="text-base text-brand-indigo/80">{INSTRUMENT_TEXTS.catalogIntro}</p>
      </header>

      {!result.ok ? (
        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">{result.message}</p>
          <Link href="/profile" className="mt-4 inline-block text-base underline">
            Вернуться в профиль
          </Link>
        </section>
      ) : result.data.length === 0 ? (
        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">{INSTRUMENT_TEXTS.catalogEmpty}</p>
        </section>
      ) : (
        <ul className="flex flex-col gap-4">
          {result.data.map((item) => {
            const canOpenResult = item.status === "COMPLETED" && item.attemptId;
            const href = canOpenResult
              ? `/tests/${item.key}/result`
              : `/tests/${item.key}`;
            const cta = canOpenResult
              ? INSTRUMENT_TEXTS.resultCta
              : item.status === "IN_PROGRESS"
                ? INSTRUMENT_TEXTS.continueCta
                : INSTRUMENT_TEXTS.startCta;

            return (
              <li key={item.key}>
                <section className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl">{item.title}</h2>
                    {item.leaderOnly ? (
                      <span className="rounded-full bg-brand-violet/15 px-3 py-1 text-xs text-brand-indigo">
                        {INSTRUMENT_TEXTS.leaderOnlyBadge}
                      </span>
                    ) : null}
                    {item.recurring ? (
                      <span className="rounded-full bg-brand-blue/15 px-3 py-1 text-xs text-brand-indigo">
                        {INSTRUMENT_TEXTS.recurringBadge}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-base text-brand-indigo/80">{item.description}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-indigo/60">
                    <span>≈ {item.estimatedMinutes} мин</span>
                    {item.recurringMonths ? (
                      <span>
                        {item.recurringMonths <= 1
                          ? INSTRUMENT_TEXTS.recurringMonthly
                          : INSTRUMENT_TEXTS.recurringQuarterly}
                      </span>
                    ) : null}
                    <span>{STATUS_LABELS[item.status]}</span>
                    <span>
                      {item.visibility === "SELF_OR_SHARED"
                        ? INSTRUMENT_TEXTS.visibilityShareable
                        : INSTRUMENT_TEXTS.visibilitySelf}
                    </span>
                  </div>

                  <Link
                    href={href}
                    className="mt-1 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
                  >
                    {cta}
                  </Link>
                </section>
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/profile" className="inline-block text-base underline">
        Вернуться в профиль
      </Link>
    </main>
  );
}
