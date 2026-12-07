import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SurveyForm } from "@/components/survey/survey-form";
import { getCurrentUser } from "@/server/auth/current-user";
import { getSurveyState } from "@/server/survey/service";

export const metadata: Metadata = {
  title: "Опрос",
};

export default async function SurveyCyclePage({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/survey/${cycleId}`)}`);
  }

  const result = await getSurveyState(user.id, cycleId);

  if (!result.ok) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">Экран 3 · Опрос</p>
          <h1 className="text-4xl">Опрос недоступен</h1>
        </header>

        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">{result.message}</p>
          <Link href="/profile" className="mt-4 inline-block text-base underline">
            Вернуться в профиль
          </Link>
        </section>
      </main>
    );
  }

  if (!result.data) {
    redirect("/survey");
  }

  return <SurveyForm state={result.data} />;
}
