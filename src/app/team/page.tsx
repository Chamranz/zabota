import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { BrandAvatar, BrandIcon } from "@/components/brand/brand-image";
import { RestartCycleButton } from "@/components/survey/restart-cycle-button";
import { StartCycleButton } from "@/components/survey/start-cycle-button";
import { InviteControls } from "@/components/team/invite-controls";
import { LeaveTeamForm } from "@/components/team/leave-team-form";
import { TeamSettingsForm } from "@/components/team/team-settings-form";
import { nextCycleStart } from "@/core/survey/window";
import { aliasAvatar, themeAvatar } from "@/core/team/alias-icons";
import type { MemberTeamRosterView, MembershipState, TeamRole } from "@/core/team/types";
import { getCurrentUser } from "@/server/auth/current-user";
import { getLeaderCycleSummary } from "@/server/survey/service";
import { getMemberTeamRoster, getTeamOverview } from "@/server/team/service";

export const metadata: Metadata = {
  title: "Команда",
};

const frequencyLabels = {
  WEEK: "Раз в неделю",
  BIWEEK: "Раз в две недели",
  MONTH: "Раз в месяц",
} as const;

const memberStatusLabels: Record<MembershipState, string> = {
  ACTIVE: "В команде",
  INVITED: "Приглашение не принято",
  REVOKED: "Участие отозвано",
};

const memberStatusTones: Record<MembershipState, string> = {
  ACTIVE: "bg-brand-blue/15 text-brand-indigo",
  INVITED: "bg-brand-violet/15 text-brand-indigo",
  REVOKED: "bg-brand-indigo/10 text-brand-indigo/60",
};

const memberRoleLabels: Record<TeamRole, string> = {
  LEADER: "Руководитель",
  MEMBER: "Сотрудник",
};

const memberRoleTones: Record<TeamRole, string> = {
  LEADER: "bg-brand-indigo/10 text-brand-indigo",
  MEMBER: "bg-brand-blue/10 text-brand-indigo/80",
};

function membersWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return "участник";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "участника";

  return "участников";
}

function MemberTeamRoster({ roster }: { roster: MemberTeamRosterView }) {
  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <BrandBackdrop
        idPrefix="team-member-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 7 · Команда</p>
        <h1 className="text-4xl">{roster.teamName}</h1>
        <p className="text-base text-brand-indigo/80">
          В команде {roster.size} {membersWord(roster.size)}.
        </p>
      </header>

      <section className="rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Участники под псевдонимами</h2>
        <p className="mt-2 text-sm text-brand-indigo/70">
          Видны только псевдонимы, роли и статусы. Личные данные и диагностика команды
          сюда не попадают.
        </p>

        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {roster.members.map((member, index) => (
            <li
              key={`${member.aliasLabel ?? "member"}-${index}`}
              className="animate-rise flex items-center gap-4 rounded-2xl border border-brand-indigo/10 bg-brand-indigo/[0.03] p-4"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand-blue/15">
                {member.aliasLabel ? (
                  <BrandAvatar
                    kind={aliasAvatar(member.aliasLabel).kind}
                    name={aliasAvatar(member.aliasLabel).name}
                    alt={member.aliasLabel}
                    size={56}
                  />
                ) : (
                  <BrandIcon name="user" size={28} />
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="truncate text-lg font-medium">
                  {member.aliasLabel ?? "Псевдоним не назначен"}
                </span>
                <span className="flex flex-wrap gap-2">
                  <span
                    className={`inline-flex w-fit rounded-full px-3 py-1 text-sm font-medium ${memberRoleTones[member.role]}`}
                  >
                    {memberRoleLabels[member.role]}
                  </span>
                  <span
                    className={`inline-flex w-fit rounded-full px-3 py-1 text-sm font-medium ${memberStatusTones[member.status]}`}
                  >
                    {memberStatusLabels[member.status]}
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Выход из команды</h2>
        <p className="mt-2 text-sm text-brand-indigo/70">
          Если хочешь перейти в другую команду, сначала покинь текущую. Потом открой
          новую ссылку-приглашение.
        </p>
        <div className="mt-4">
          <LeaveTeamForm />
        </div>
      </section>

      <Link href="/profile" className="text-base underline">
        Перейти в профиль
      </Link>
    </main>
  );
}

const cycleStatusLabels = {
  DRAFT: "черновик",
  ACTIVE: "идёт сейчас",
  CLOSED: "закрыт",
} as const;

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Moscow",
});

export default async function TeamPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fteam");
  }

  const overview = await getTeamOverview(user.id);

  // Не владелец — сотрудник: отдаём урезанный состав команды под псевдонимами
  // (без готовности, опроса, приглашений и настроек). Если команды нет вовсе —
  // на создание.
  if (!overview) {
    const roster = await getMemberTeamRoster(user.id);

    if (!roster) {
      redirect("/team/new");
    }

    return <MemberTeamRoster roster={roster} />;
  }

  const cycleSummary = await getLeaderCycleSummary(user.id);

  const activeInvite = overview.invites.find((invite) => invite.status === "ACTIVE") ?? null;
  const readinessTone = overview.readiness.ready
    ? "bg-status-green/10 text-status-green"
    : "bg-status-yellow/10 text-status-yellow";

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <BrandBackdrop
        idPrefix="team-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 7 · Команда</p>
        <h1 className="text-4xl">{overview.teamName}</h1>
        <p className="flex items-center gap-2 text-base text-brand-indigo/80">
          <BrandAvatar
            kind={themeAvatar(overview.aliasThemeTitle).kind}
            name={themeAvatar(overview.aliasThemeTitle).name}
            size={32}
          />
          Набор псевдонимов: {overview.aliasThemeTitle ?? "не выбран"} ·{" "}
          {frequencyLabels[overview.frequency]}
        </p>
      </header>

      <section className={`rounded-lg p-5 ${readinessTone}`}>
        <h2 className="text-lg">Готовность к опросу</h2>
        <p className="mt-2 text-base">
          Приняли приглашение: {overview.readiness.accepted} из {overview.readiness.required}.
        </p>
        <p className="mt-1 text-sm">
          {overview.readiness.ready
            ? "Команда готова: можно запускать опрос."
            : `Нужно ещё ${overview.readiness.remaining} принятых приглашений.`}
        </p>
      </section>

      <section className="flex flex-col gap-4 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <div>
          <h2 className="text-xl">Опрос команды</h2>
          <p className="mt-2 text-sm text-brand-indigo/70">
            Окно — 3 рабочих дня без субботы и воскресенья. Сотрудники проходят 12
            вопросов, руководитель — 8, без блока «Я и руководитель».
          </p>
        </div>

        {cycleSummary ? (
          <div className="flex flex-col gap-2 rounded-md border border-brand-indigo/10 px-4 py-3">
            <p className="text-base font-medium">
              Статус: {cycleStatusLabels[cycleSummary.status]}
            </p>
            <p className="text-sm text-brand-indigo/70">
              Окно до {dateTimeFormatter.format(cycleSummary.windowEndsAt)} (МСК).
            </p>
            <p className="text-sm text-brand-indigo/70">
              Отправили: {cycleSummary.submittedCount} из {cycleSummary.totalSubmissions}{" "}
              (включая руководителя). В процессе: {cycleSummary.inProgressCount}.
            </p>
            <p className="text-sm text-brand-indigo/60">
              Следующий плановый старт:{" "}
              {dateTimeFormatter.format(
                nextCycleStart(cycleSummary.startsAt, overview.frequency),
              )}{" "}
              (МСК). Частоту можно изменить в настройках.
            </p>
          </div>
        ) : (
          <p className="text-base text-brand-indigo/80">Циклов ещё не было.</p>
        )}

        <StartCycleButton
          ready={overview.readiness.ready}
          activeCycleId={cycleSummary?.status === "ACTIVE" ? cycleSummary.cycleId : null}
          remaining={overview.readiness.remaining}
        />

        {cycleSummary?.status === "ACTIVE" ? <RestartCycleButton /> : null}

        <p className="text-sm text-brand-indigo/60">
          Опрос запускается вручную: руководитель выбирает момент, когда команда готова.
        </p>
      </section>

      <section className="flex flex-col gap-4 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <div>
          <h2 className="text-xl">Ссылка-приглашение</h2>
          <p className="mt-2 text-sm text-brand-indigo/70">
            {activeInvite
              ? `Активная ссылка действует до ${dateFormatter.format(activeInvite.expiresAt)}. Приняли по ней: ${activeInvite.acceptedCount}.`
              : "Активной ссылки нет. Выпусти новую, чтобы приглашать людей."}
          </p>
        </div>

        <InviteControls activeInviteId={activeInvite?.id ?? null} />

        <p className="text-sm text-brand-indigo/60">
          Ссылка показывается один раз при выпуске. Если потерял — выпусти новую:
          старая перестанет работать.
        </p>
      </section>

      <section className="rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Участники под псевдонимами ({overview.activeMembers})</h2>
        <p className="mt-2 text-sm text-brand-indigo/70">
          Руководитель видит только псевдонимы, роли и статусы. Почта и имена сюда не
          попадают. Размер команды считается с руководителем.
        </p>

        {overview.members.length === 0 ? (
          <p className="mt-4 text-base">Пока никто не принял приглашение.</p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {overview.members.map((member, index) => (
              <li
                key={`${member.aliasLabel ?? "member"}-${index}`}
                className="animate-rise flex items-center gap-4 rounded-2xl border border-brand-indigo/10 bg-brand-indigo/[0.03] p-4 transition-transform hover:-translate-y-0.5"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand-blue/15">
                  {member.aliasLabel ? (
                    <BrandAvatar
                      kind={aliasAvatar(member.aliasLabel).kind}
                      name={aliasAvatar(member.aliasLabel).name}
                      alt={member.aliasLabel}
                      size={56}
                    />
                  ) : (
                    <BrandIcon name="user" size={28} />
                  )}
                </span>
                <span className="flex min-w-0 flex-col gap-1.5">
                  <span className="truncate text-lg font-medium">
                    {member.aliasLabel ?? "Псевдоним не назначен"}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1 text-sm font-medium ${memberRoleTones[member.role]}`}
                    >
                      {memberRoleLabels[member.role]}
                    </span>
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1 text-sm font-medium ${memberStatusTones[member.status]}`}
                    >
                      {memberStatusLabels[member.status]}
                    </span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Настройки</h2>
        <p className="mt-2 text-sm text-brand-indigo/70">
          Набор псевдонимов фиксируется при создании команды. Название и частоту можно
          менять.
        </p>
        <div className="mt-4">
          <TeamSettingsForm name={overview.teamName} frequency={overview.frequency} />
        </div>
      </section>

      <Link href="/profile" className="text-base underline">
        Перейти в профиль
      </Link>
    </main>
  );
}
