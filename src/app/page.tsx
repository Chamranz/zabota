import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { BrandArcs } from "@/components/brand/brand-arcs";
import { BrandAnimal, BrandAvatar, BrandIcon } from "@/components/brand/brand-image";
import { Logo } from "@/components/brand/logo";
import { getCurrentUser } from "@/server/auth/current-user";

const heroAnimals = ["otter", "owl", "fox", "hare", "bear", "hedgehog"];

const natureIcons = ["tree", "pine", "leaf", "sprout", "mountain", "sun", "cloud", "acorn"];
const spaceIcons = ["planet", "star", "moon", "rocket", "comet", "orbit"];

const features = [
  {
    icon: "play",
    title: "Короткий пульс-опрос",
    text: "3–5 минут, один вопрос на экран, ответы сохраняются автоматически.",
  },
  {
    icon: "chart",
    title: "Понятный светофор",
    text: "Состояние команды и слабые направления — без имён и личных баллов.",
  },
  {
    icon: "compass",
    title: "Тесты и карта ролей",
    text: "Большая пятёрка (IPIP) и сильные стороны команды под псевдонимами.",
  },
  {
    icon: "hand-heart",
    title: "Забота и поддержка",
    text: "Сигнал «нужна помощь» и подсказки, как начать разговор.",
  },
];

const primaryLink =
  "inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-indigo px-6 py-3 text-base font-medium text-brand-surface shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5";
const secondaryLink =
  "inline-flex min-h-12 items-center gap-2 rounded-lg border border-brand-indigo/20 bg-brand-surface px-6 py-3 text-base font-medium text-brand-indigo shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-col gap-12 overflow-hidden px-4 py-16">
      <BrandArcs className="pointer-events-none absolute -top-10 right-0 h-72 w-[560px] max-w-[85%] opacity-80" />

      <header className="relative flex flex-col items-start gap-4">
        <Logo height={44} />
        <h1 className="max-w-3xl text-4xl sm:text-5xl">
          Замечать важное.
          <br />
          Действовать вовремя.
        </h1>
        <p className="max-w-2xl text-lg text-brand-indigo/80">
          «Забота.» помогает команде осмысленно относиться к своему состоянию —
          и превращать понимание в конкретные шаги поддержки.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <Link href="/profile" className={primaryLink}>
                <BrandIcon name="arrow-right" size={22} />
                Открыть профиль
              </Link>
              <form action={logoutAction}>
                <button type="submit" className={secondaryLink}>
                  <BrandIcon name="logout" size={22} />
                  Выйти
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/team/new" className={primaryLink}>
                <BrandIcon name="plus" size={22} />
                Создать команду
              </Link>
              <Link href="/login" className={secondaryLink}>
                <BrandIcon name="arrow-right" size={22} />
                Войти
              </Link>
            </>
          )}
        </div>
      </header>

      <section
        aria-label="Псевдонимы команды"
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]"
      >
        {heroAnimals.map((animal) => (
          <BrandAnimal key={animal} name={animal} size={64} />
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {features.map((feature) => (
          <div
            key={feature.title}
            className="flex gap-3 rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5"
          >
            <BrandIcon name={feature.icon} size={40} />
            <div>
              <h2 className="text-lg">{feature.title}</h2>
              <p className="mt-1 text-sm text-brand-indigo/70">{feature.text}</p>
            </div>
          </div>
        ))}
      </section>

      <section
        aria-hidden="true"
        className="flex flex-wrap items-center justify-center gap-6 rounded-2xl bg-brand-surface/60 p-6"
      >
        {natureIcons.map((name) => (
          <BrandAvatar key={`nature-${name}`} kind="nature" name={name} size={40} />
        ))}
        {spaceIcons.map((name) => (
          <BrandAvatar key={`space-${name}`} kind="space" name={name} size={40} />
        ))}
      </section>
    </main>
  );
}
