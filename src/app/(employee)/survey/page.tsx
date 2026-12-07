import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 3 · Опрос</p>
        <h1 className="text-4xl">Сейчас нет активного опроса</h1>
      </header>

      <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <p className="text-base text-brand-indigo/80">
          {result.ok
            ? "Когда руководитель запустит цикл, здесь появится короткая анкета. Окно опроса — 3 рабочих дня."
            : result.message}
        </p>
        <p className="mt-3 text-sm text-brand-indigo/70">
          Прогресс сохраняется автоматически, поэтому вернуться можно в любой момент,
          пока открыто окно.
        </p>
        <Link href="/profile" className="mt-4 inline-block text-base underline">
          Вернуться в профиль
        </Link>
      </section>
    </main>
  );
}
