import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { BrandIcon } from "@/components/brand/brand-image";
import { HelpSignalForm } from "@/components/help-signal/help-signal-form";
import { HELP_SIGNAL_TEXTS } from "@/content/help-signal";
import { getActorContext } from "@/server/auth/actor";
import { getCurrentUser } from "@/server/auth/current-user";
import { getMyHelpSignal } from "@/server/help-signal/service";

export const metadata: Metadata = {
  title: "Нужна помощь",
};

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Moscow",
});

export default async function HelpPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fhelp");
  }

  const actor = await getActorContext(user.id);

  if (!actor || actor.role !== "MEMBER") {
    redirect("/profile");
  }

  const signal = await getMyHelpSignal(user.id);

  return (
    <main className="relative mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12">
      <BrandBackdrop
        idPrefix="help-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{HELP_SIGNAL_TEXTS.eyebrow}</p>
        <h1 className="text-4xl">{HELP_SIGNAL_TEXTS.title}</h1>
        <p className="max-w-xl text-base text-brand-indigo/80">{HELP_SIGNAL_TEXTS.intro}</p>
      </header>

      <section className="animate-rise flex items-center gap-4 rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-2xl bg-brand-violet/15">
          <BrandIcon name="hand-heart" size={36} />
        </span>
        <p className="text-base text-brand-indigo/80">
          Подсказка, как бережно начать разговор и предложить поддержку.
        </p>
      </section>

      {signal.status !== "NONE" ? (
        <section
          aria-labelledby="current-signal"
          className="flex flex-col gap-2 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
        >
          <h2 id="current-signal" className="text-xl">
            {HELP_SIGNAL_TEXTS.currentTitle}
          </h2>
          <p className="text-base font-medium">
            {signal.status === "NEW"
              ? HELP_SIGNAL_TEXTS.currentStatusNew
              : HELP_SIGNAL_TEXTS.currentStatusAcknowledged}
          </p>
          <p className="text-sm text-brand-indigo/80">
            {signal.withName
              ? `${HELP_SIGNAL_TEXTS.currentWithName}: ${signal.displayName ?? ""}`
              : HELP_SIGNAL_TEXTS.currentWithAlias}
          </p>
          {signal.reasonLabel ? (
            <p className="text-sm text-brand-indigo/70">
              {HELP_SIGNAL_TEXTS.currentReasonPrefix}: {signal.reasonLabel}
            </p>
          ) : null}
          {signal.createdAt ? (
            <p className="text-sm text-brand-indigo/60">
              {HELP_SIGNAL_TEXTS.currentSentPrefix}:{" "}
              {dateTimeFormatter.format(signal.createdAt)} (МСК)
            </p>
          ) : null}
          <p className="text-sm text-brand-indigo/60">{HELP_SIGNAL_TEXTS.currentUpdateHint}</p>
        </section>
      ) : null}

      <HelpSignalForm current={signal} />

      <Link href="/result" className="text-base underline">
        {HELP_SIGNAL_TEXTS.backToResult}
      </Link>
    </main>
  );
}
