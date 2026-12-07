import type { Metadata } from "next";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { HumanScene } from "@/components/brand/human-illustration";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Вход",
};

export default function LoginPage() {
  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-16">
      <BrandBackdrop
        idPrefix="login-backdrop"
        className="-inset-x-4 -top-10 h-80"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <h1 className="text-4xl">Вход в сервис</h1>
        <p className="max-w-2xl text-base text-brand-indigo/80">
          Войди по рабочей почте — без пароля. Если аккаунта ещё нет, он создастся сам.
        </p>
      </header>

      <div className="relative grid gap-6 sm:grid-cols-2 sm:items-center">
        <section className="animate-rise rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
          <LoginForm />
        </section>
        <HumanScene
          scene="welcome"
          title="Вход в «Забота.» по рабочей почте"
          className="mx-auto hidden h-56 w-full max-w-xs sm:block"
        />
      </div>
    </main>
  );
}
