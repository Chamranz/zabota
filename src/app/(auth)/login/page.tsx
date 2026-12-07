import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Вход",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl">Вход в сервис</h1>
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
