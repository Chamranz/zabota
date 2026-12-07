import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { HumanScene } from "@/components/brand/human-illustration";
import { ResultView } from "@/components/result/result-view";
import { RESULT_TEXTS } from "@/content/result";
import { getCurrentUser } from "@/server/auth/current-user";
import { getPersonalResult } from "@/server/result/service";

export const metadata: Metadata = {
  title: "Мой результат",
};

export default async function ResultPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fresult");
  }

  const result = await getPersonalResult(user.id);

  if (result.status === "NO_RESULT") {
    return (
      <main className="relative mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <BrandBackdrop
          idPrefix="result-backdrop"
          className="-inset-x-4 -top-8 h-72"
          showMotifs={false}
        />

        <header className="relative flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">{RESULT_TEXTS.eyebrow}</p>
          <h1 className="text-4xl">{RESULT_TEXTS.emptyTitle}</h1>
        </header>

        <section className="animate-rise flex flex-col items-center gap-4 rounded-2xl bg-brand-surface p-6 text-center shadow-[var(--shadow-card)]">
          <HumanScene
            scene="survey"
            title="Результат появится после первого пройденного опроса"
            className="h-52 w-full max-w-sm"
          />
          <p className="max-w-md text-base text-brand-indigo/80">{RESULT_TEXTS.emptyDescription}</p>
          <div className="flex w-full max-w-md flex-col gap-3">
            <Link
              href="/survey"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
            >
              {RESULT_TEXTS.emptyCta}
            </Link>
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
            >
              {RESULT_TEXTS.profileCta}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return <ResultView view={result.view} />;
}
