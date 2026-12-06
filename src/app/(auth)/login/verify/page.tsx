import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = {
  title: "Код входа",
};

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  if (!email) {
    redirect("/login");
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/login" className="text-sm text-brand-indigo/60">
          Забота.
        </Link>
        <h1 className="text-3xl">Введи код</h1>
        <p className="text-base text-brand-indigo/80">
          Письмо отправлено на <span className="font-medium">{email}</span>. Код действует 10 минут.
        </p>
      </header>

      <section className="rounded-lg bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <VerifyForm email={email} />
      </section>

      <Link href="/login" className="text-sm text-brand-indigo/70 underline">
        Указать другую почту
      </Link>
    </main>
  );
}
