import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Вход",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="w-fit" aria-label="Забота.">
          <Logo />
        </Link>
        <h1 className="text-3xl">Вход в сервис</h1>
        <p className="text-base text-brand-indigo/80">
          Войди по рабочей почте — без пароля. Если аккаунта ещё нет, он создастся сам.
        </p>
      </header>

      <section className="rounded-lg bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <LoginForm />
      </section>
    </main>
  );
}
