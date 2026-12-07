import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateTeamForm } from "@/components/team/create-team-form";
import { prisma } from "@/db/prisma";
import { getCurrentUser } from "@/server/auth/current-user";
import { getTeamOverview } from "@/server/team/service";

export const metadata: Metadata = {
  title: "Создание команды",
};

export default async function NewTeamPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam%2Fnew");
  }

  const existing = await getTeamOverview(user.id);

  if (existing) {
    redirect("/team");
  }

  const themes = await prisma.aliasTheme.findMany({
    orderBy: { key: "asc" },
    select: { id: true, title: true, labels: true },
  });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 6 · Создание команды</p>
        <h1 className="text-4xl">Заведи команду</h1>
        <p className="text-base text-brand-indigo/80">
          Одна команда от 1 до 15 человек. Первый опрос станет доступен после одного
          принятого приглашения.
        </p>
      </header>

      <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        {themes.length === 0 ? (
          <p role="alert" className="text-sm text-status-red">
            Наборы псевдонимов не найдены. Попроси администратора выполнить seed.
          </p>
        ) : (
          <CreateTeamForm themes={themes} />
        )}
      </section>

      <Link href="/profile" className="text-base underline">
        Вернуться в профиль
      </Link>
    </main>
  );
}
