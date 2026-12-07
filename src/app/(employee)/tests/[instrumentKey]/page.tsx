import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InstrumentForm } from "@/components/instruments/instrument-form";
import { INSTRUMENT_TEXTS } from "@/content/instruments/texts";
import { getCurrentUser } from "@/server/auth/current-user";
import { getInstrumentAttemptState } from "@/server/instruments/service";

export const metadata: Metadata = {
  title: "Прохождение теста",
};

export default async function InstrumentAttemptPage({
  params,
}: {
  params: Promise<{ instrumentKey: string }>;
}) {
  const { instrumentKey } = await params;
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/tests/${instrumentKey}`)}`);
  }

  const result = await getInstrumentAttemptState(user.id, instrumentKey);

  if (!result.ok) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">{INSTRUMENT_TEXTS.attemptEyebrow}</p>
          <h1 className="text-4xl">{INSTRUMENT_TEXTS.attemptUnavailable}</h1>
        </header>
        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-base text-brand-indigo/80">{result.message}</p>
          <Link href="/tests" className="mt-4 inline-block text-base underline">
            {INSTRUMENT_TEXTS.resultBackToCatalog}
          </Link>
        </section>
      </main>
    );
  }

  return <InstrumentForm state={result.data} />;
}
