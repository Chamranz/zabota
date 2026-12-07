import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">{RESULT_TEXTS.eyebrow}</p>
          <h1 className="text-4xl">{RESULT_TEXTS.emptyTitle}</h1>
        </header>

        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">{RESULT_TEXTS.emptyDescription}</p>
          <Link
            href="/survey"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
          >
            {RESULT_TEXTS.emptyCta}
          </Link>
          <Link
            href="/profile"
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
          >
            {RESULT_TEXTS.profileCta}
          </Link>
        </section>
      </main>
    );
  }

  return <ResultView view={result.view} />;
}
