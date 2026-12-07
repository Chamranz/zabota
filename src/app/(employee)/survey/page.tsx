import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { HumanScene } from "@/components/brand/human-illustration";
import { getCurrentUser } from "@/server/auth/current-user";
import { getSurveyState } from "@/server/survey/service";

export const metadata: Metadata = {
  title: "Опрос",
};

export default async function SurveyPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fsurvey");
  }

  const result = await getSurveyState(user.id);

  if (result.ok && result.data) {
    redirect(`/survey/${result.data.cycleId}`);
  }

  return (
    <main className="relative mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
      <BrandBackdrop
        idPrefix="survey-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 3 · Опрос</p>
        <h1 className="text-4xl">Сейчас нет активного опроса</h1>
      </header>

      <section className="animate-rise flex flex-col items-center gap-4 rounded-2xl bg-brand-surface p-6 text-center shadow-[var(--shadow-card)]">
        <HumanScene
          scene="survey"
          title="Короткая анкета появится, когда руководитель запустит цикл"
          className="h-52 w-full max-w-sm"
        />
        <p className="max-w-md text-base text-brand-indigo/80">
          {result.ok
            ? "Когда руководитель запустит цикл, здесь появится короткая анкета. Окно опроса — 3 рабочих дня."
            : result.message}
        </p>
        <p className="max-w-md text-sm text-brand-indigo/70">
          Прогресс сохраняется автоматически, поэтому вернуться можно в любой момент,
          пока открыто окно.
        </p>
        <Link
          href="/profile"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
        >
          Вернуться в профиль
        </Link>
      </section>
    </main>
  );
}
