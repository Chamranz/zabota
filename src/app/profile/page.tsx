import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { BrandAvatar, BrandIcon } from "@/components/brand/brand-image";
import { DeleteAccountForm } from "@/components/consent/delete-account-form";
import { RevokeConsentForm } from "@/components/consent/revoke-consent-form";
import { AccountShareToggle } from "@/components/instruments/account-share-toggle";
import { INSTRUMENT_TEXTS } from "@/content/instruments/texts";
import { NotificationSettingsForm } from "@/components/notifications/notification-settings-form";
import { TelegramLink } from "@/components/notifications/telegram-link";
import { SurveyBanner } from "@/components/survey/survey-banner";
import { VisibilityMatrix } from "@/components/visibility-matrix";
import type { ConsentDenialReason } from "@/core/consent/rules";
import { aliasAvatar } from "@/core/team/alias-icons";
import type { MembershipState } from "@/core/team/types";
import { getCurrentUser } from "@/server/auth/current-user";
import { getConsentState } from "@/server/consent/service";
import { getAccountSharing } from "@/server/instruments/service";
import { getNotificationSettings } from "@/server/notifications/service";
import { getSurveyIndicator } from "@/server/survey/service";
import { getMemberTeamView } from "@/server/team/service";
import { logoutAction } from "../(auth)/actions";

export const metadata: Metadata = {
  title: "Профиль",
};

const roleLabels: Record<string, string> = {
  LEADER: "Руководитель",
  MEMBER: "Сотрудник",
};

const denialLabels: Record<ConsentDenialReason, string> = {
  MISSING: "Согласие не дано",
  REVOKED: "Согласие отозвано",
  OUTDATED: "Нужно согласие на новую редакцию",
};

const membershipLabels: Record<MembershipState, string> = {
  ACTIVE: "Участие активное",
  INVITED: "Приглашение не принято",
  REVOKED: "Участие отозвано",
};

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default async function ProfilePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const { consent, access } = await getConsentState(user.id);
  const team = await getMemberTeamView(user.id);
  const indicator = await getSurveyIndicator(user.id);
  const notificationSettings = await getNotificationSettings(user.id);
  const accountSharing = await getAccountSharing(user.id);
  const statusLabel = access.allowed ? "Согласие действует" : denialLabels[access.reason];
  const statusTone = access.allowed
    ? "bg-status-green/10 text-status-green"
    : "bg-status-yellow/10 text-status-yellow";

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <BrandBackdrop
        idPrefix="profile-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Профиль</p>
        <h1 className="text-4xl">Твой аккаунт</h1>
      </header>

      {indicator.pending ? <SurveyBanner cycleId={indicator.cycleId} /> : null}

      <section className="animate-rise rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <dl className="flex flex-col gap-4 text-base">
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-brand-indigo/60">Почта</dt>
            <dd className="break-all">{user.email}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-brand-indigo/60">Роль</dt>
            <dd>{roleLabels[user.role] ?? user.role}</dd>
          </div>
        </dl>

        <div className={`mt-5 rounded-md px-4 py-3 ${statusTone}`}>
          <p className="text-sm font-medium">{statusLabel}</p>
          {access.allowed && consent ? (
            <p className="mt-1 text-sm text-brand-indigo/70">
              Версия {consent.docVersion}, выдано {dateFormatter.format(consent.grantedAt)}.
            </p>
          ) : (
            <Link href="/consent" className="mt-1 inline-block text-sm underline">
              Перейти к согласию
            </Link>
          )}
        </div>

        <form action={logoutAction} className="mt-6">
          <button
            type="submit"
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
          >
            Выйти
          </button>
        </form>
      </section>

      <section className="animate-rise rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Моя команда</h2>

        {team ? (
          <div className="mt-4 flex flex-col gap-4">
            <dl className="flex flex-col gap-3 text-base">
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-brand-indigo/60">Команда</dt>
                <dd>{team.teamName}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-brand-indigo/60">Твоя роль</dt>
                <dd>{roleLabels[team.role] ?? team.role}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-brand-indigo/60">Твой псевдоним</dt>
                <dd className="flex items-center gap-2">
                  {team.aliasLabel ? (
                    <BrandAvatar
                      kind={aliasAvatar(team.aliasLabel).kind}
                      name={aliasAvatar(team.aliasLabel).name}
                      alt={team.aliasLabel}
                      size={48}
                    />
                  ) : null}
                  <span>{team.aliasLabel ?? "Пока не назначен"}</span>
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-sm text-brand-indigo/60">Статус</dt>
                <dd>{membershipLabels[team.status]}</dd>
              </div>
            </dl>

          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-3 text-center text-base">
            <span className="inline-flex size-20 items-center justify-center rounded-3xl bg-brand-blue/15">
              <BrandIcon name="team" size={48} />
            </span>
            <p className="text-brand-indigo/80">
              Ты пока не в команде. Создай свою или попроси у руководителя ссылку-приглашение.
            </p>
            <Link
              href="/team/new"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
            >
              Создать команду
            </Link>
          </div>
        )}
      </section>

      <section className="animate-rise rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Уведомления</h2>
        <p className="mt-1 text-sm text-brand-indigo/70">
          Короткие напоминания о новом опросе, смене состояния команды и запросах помощи.
          Без баллов и ответов.
        </p>

        <div className="mt-4 flex flex-col gap-5">
          <NotificationSettingsForm
            emailEnabled={notificationSettings.emailEnabled}
            telegramEnabled={notificationSettings.telegramEnabled}
            telegramLinked={notificationSettings.telegramLinked}
          />

          <div className="border-t border-brand-indigo/10 pt-4">
            <TelegramLink linked={notificationSettings.telegramLinked} />
          </div>
        </div>
      </section>

      {team?.role === "MEMBER" && accountSharing.ok ? (
        <AccountShareToggle
          total={accountSharing.data.total}
          shared={accountSharing.data.shared}
          hasCompleted={accountSharing.data.hasCompleted}
        />
      ) : team?.role === "LEADER" ? (
        <section className="animate-rise rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-xl">{INSTRUMENT_TEXTS.accountShareTitle}</h2>
          <p className="mt-2 text-base text-brand-indigo/80">
            {INSTRUMENT_TEXTS.accountShareLeaderNote}
          </p>
        </section>
      ) : null}

      <VisibilityMatrix />

      <section className="animate-rise rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Управление данными</h2>

        {access.allowed ? (
          <div className="mt-4 flex flex-col gap-3">
            <p className="text-sm text-brand-indigo/70">
              Отзыв согласия удалит ответы, результаты и связку с псевдонимом.
              Действие необратимо.
            </p>
            <RevokeConsentForm />
          </div>
        ) : (
          <p className="mt-4 text-sm text-brand-indigo/70">
            Согласие не действует, поэтому данные опросов недоступны. Его можно дать
            заново на экране согласия.
          </p>
        )}

        <div className="mt-6 border-t border-brand-indigo/10 pt-6">
          <h3 className="text-base">Удалить аккаунт</h3>
          <p className="mt-1 text-sm text-brand-indigo/70">
            Аккаунт, сессии и персональные данные будут удалены, почта анонимизируется.
          </p>
          <div className="mt-3">
            <DeleteAccountForm />
          </div>
        </div>
      </section>
    </main>
  );
}
