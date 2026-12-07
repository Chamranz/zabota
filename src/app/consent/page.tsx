import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { GrantConsentForm } from "@/components/consent/grant-consent-form";
import {
  CONSENT_EFFECTIVE_DATE,
  CONSENT_SECTIONS,
  CONSENT_TEXT,
  CONSENT_VERSION,
} from "@/content/consent";
import { hashConsentDocument } from "@/core/consent/hash";
import type { ConsentDenialReason } from "@/core/consent/rules";
import { getCurrentUser } from "@/server/auth/current-user";
import { getConsentState } from "@/server/consent/service";

export const metadata: Metadata = {
  title: "Согласие",
};

const denialText: Record<ConsentDenialReason, string> = {
  MISSING: "Согласие ещё не дано. Прочитай документ и подтверди его, чтобы участвовать.",
  REVOKED: "Согласие отозвано. Чтобы вернуться к опросам, подтверди его заново.",
  OUTDATED: "Текст согласия обновился. Прочитай новую редакцию и подтверди её.",
};

export default async function ConsentPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/consent");
  }

  const state = await getConsentState(user.id);
  const docHash = hashConsentDocument(CONSENT_TEXT);

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <BrandBackdrop
        idPrefix="consent-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">Экран 2 · Согласие</p>
        <h1 className="text-4xl">Согласие на обработку данных</h1>
        <p className="text-sm text-brand-indigo/70">
          Редакция {CONSENT_VERSION} от {CONSENT_EFFECTIVE_DATE}. Хеш документа:{" "}
          <span className="break-all font-mono text-xs" title={docHash}>
            {docHash.slice(0, 16)}…
          </span>
        </p>
      </header>

      {state.access.allowed ? (
        <section className="rounded-lg bg-status-green/10 p-5">
          <h2 className="text-lg">Согласие действует</h2>
          <p className="mt-2 text-sm">
            Ты можешь отозвать его в профиле.{" "}
            <Link href="/profile" className="underline">
              Перейти в профиль
            </Link>
          </p>
        </section>
      ) : (
        <section className="rounded-lg bg-status-yellow/10 p-5">
          <h2 className="text-lg">Что нужно подтвердить</h2>
          <p className="mt-2 text-sm">{denialText[state.access.reason]}</p>
        </section>
      )}

      <article className="animate-rise flex flex-col gap-6 rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        {CONSENT_SECTIONS.map((section) => (
          <section key={section.heading} className="flex flex-col gap-2">
            <h2 className="text-lg">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-base">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>

      <p className="text-sm">
        Полная{" "}
        <Link href="/privacy" className="underline">
          политика обработки персональных данных
        </Link>
        .
      </p>

      {state.access.allowed ? null : (
        <section className="flex flex-col gap-4">
          <GrantConsentForm docVersion={CONSENT_VERSION} />
          <Link
            href="/"
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-center text-base font-medium text-brand-indigo"
          >
            Не участвовать
          </Link>
          <p className="text-sm text-brand-indigo/60">
            Отказ ни на что не влияет. Вернуться можно в любой момент.
          </p>
        </section>
      )}
    </main>
  );
}
