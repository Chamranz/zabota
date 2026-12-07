import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInviteForm } from "@/components/team/accept-invite-form";
import { VisibilityMatrix } from "@/components/visibility-matrix";
import { getCurrentUser } from "@/server/auth/current-user";
import {
  getActiveMemberTeamView,
  resolveInvite,
} from "@/server/team/service";

export const metadata: Metadata = {
  title: "Приглашение",
};

const statusText = {
  EXPIRED: "Срок действия ссылки истёк. Попроси руководителя выпустить новую.",
  REVOKED: "Ссылка отозвана руководителем. Попроси новую.",
} as const;

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await resolveInvite(token);
  const user = await getCurrentUser();
  const memberTeam = user ? await getActiveMemberTeamView(user.id) : null;
  const alreadyInTeam = Boolean(memberTeam && memberTeam.teamId === invite.teamId);
  const loginHref = `/login?next=${encodeURIComponent(`/invite/${token}`)}`;

  if (invite.status === "INVALID") {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">Экран 1 · Приглашение</p>
          <h1 className="text-4xl">Ссылка не найдена</h1>
        </header>

        <p role="alert" className="rounded-md bg-status-red/10 px-4 py-3 text-sm text-status-red">
          Возможно, ссылка скопирована не полностью или уже заменена новой.
        </p>

        <Link href="/" className="text-base underline">
          На главную
        </Link>
      </main>
    );
  }

  if (invite.status === "EXPIRED" || invite.status === "REVOKED") {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">Экран 1 · Приглашение</p>
          <h1 className="text-4xl">Приглашение недействительно</h1>
          <p className="text-base text-brand-indigo/80">
            Команда: {invite.teamName ?? "неизвестна"}.
          </p>
        </header>

        <p role="alert" className="rounded-md bg-status-yellow/10 px-4 py-3 text-sm text-status-yellow">
          {statusText[invite.status]}
        </p>

        <Link href="/" className="text-base underline">
          На главную
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 1 · Приглашение</p>
        <h1 className="text-4xl">Тебя пригласили в команду «{invite.teamName}»</h1>
        <p className="text-base text-brand-indigo/80">
          Сервис «Забота.» помогает команде замечать, как меняется состояние, и вовремя
          поддерживать друг друга. Участие добровольное.
        </p>
      </header>

      <section className="rounded-lg bg-brand-blue/10 p-5">
        <p className="text-sm text-brand-indigo/60">Набор псевдонимов</p>
        <p className="mt-1 text-2xl font-semibold">{invite.themeTitle ?? "Псевдонимы"}</p>
        {invite.sampleLabels.length > 0 ? (
          <p className="mt-2 text-sm text-brand-indigo/70">
            Например: {invite.sampleLabels.join(", ")}. Настоящий псевдоним назначится
            при вступлении и будет постоянным: так видна динамика, но не имя.
          </p>
        ) : null}
      </section>

      <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Зачем это нужно</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-base">
          <li>Короткий опрос раз в период помогает замечать перегрузку раньше.</li>
          <li>Ты сразу видишь свой результат и понятные советы.</li>
          <li>Руководитель видит только состояние команды под псевдонимами.</li>
        </ul>
      </section>

      <VisibilityMatrix />

      {alreadyInTeam ? (
        <section className="rounded-lg bg-status-green/10 p-5">
          <h2 className="text-lg">Ты уже в этой команде</h2>
          <p className="mt-2 text-sm">
            Твой псевдоним: {memberTeam?.aliasLabel ?? "назначается"}.
          </p>
          <Link href="/profile" className="mt-3 inline-block text-base underline">
            Перейти в профиль
          </Link>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          {user ? (
            <AcceptInviteForm token={token} />
          ) : (
            <Link
              href={loginHref}
              className="min-h-11 rounded-md bg-brand-indigo px-5 py-3 text-center text-base font-medium text-brand-surface"
            >
              Войти и принять приглашение
            </Link>
          )}

          <Link
            href="/"
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-center text-base font-medium text-brand-indigo"
          >
            Не участвовать
          </Link>
          <p className="text-sm text-brand-indigo/60">
            Отказ ни на что не влияет. Ты сможешь вернуться, если передумаешь.
          </p>
        </section>
      )}
    </main>
  );
}
