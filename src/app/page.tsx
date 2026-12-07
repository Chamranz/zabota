import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { BrandIcon } from "@/components/brand/brand-image";
import { HumanScene } from "@/components/brand/human-illustration";
import { Logo } from "@/components/brand/logo";
import { getCurrentUser } from "@/server/auth/current-user";

const features = [
  {
    icon: "play",
    title: "Короткий пульс-опрос",
    text: "Несколько минут раз в неделю. Один вопрос на экран, прогресс сохраняется сам — вернуться можно в любой момент.",
  },
  {
    icon: "chart",
    title: "Понятный светофор",
    text: "Команда видит общее состояние и слабое направление. Только агрегаты и псевдонимы — без имён и личных баллов.",
  },
  {
    icon: "compass",
    title: "Тесты и карта ролей",
    text: "Большая пятёрка и сильные стороны команды. Результат твой, пока ты сам не решишь им поделиться.",
  },
  {
    icon: "hand-heart",
    title: "Забота и поддержка",
    text: "Если тяжело, можно подать сигнал. Руководитель получит подсказку, как начать разговор — без имён, если выбрал псевдоним.",
  },
];

const steps = [
  {
    icon: "team",
    title: "Собери команду",
    text: "Создай команду, выбери набор псевдонимов и пригласи людей одной ссылкой.",
  },
  {
    icon: "play",
    title: "Пройдите опрос",
    text: "Раз в неделю — короткая анкета. Ответы видит только сервис, команде достаётся общая картина.",
  },
  {
    icon: "hand-heart",
    title: "Действуйте бережно",
    text: "Руководитель получает состояние и три конкретных шага. Сотрудник — свой результат и поддержку.",
  },
];

const primaryLink =
  "inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-indigo px-6 py-3 text-base font-medium text-brand-surface shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5";
const secondaryLink =
  "inline-flex min-h-12 items-center gap-2 rounded-lg border border-brand-indigo/20 bg-brand-surface px-6 py-3 text-base font-medium text-brand-indigo shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-col gap-14 px-4 py-16">
      <BrandBackdrop
        idPrefix="home-backdrop"
        className="-inset-x-4 -top-10 h-[560px]"
      />

      <header className="relative flex flex-col items-start gap-5">
        <Logo height={44} />
        <h1 className="max-w-3xl text-4xl sm:text-5xl">
          Замечать важное.
          <br />
          Действовать вовремя.
        </h1>
        <p className="max-w-2xl text-lg text-brand-indigo/80">
          «Забота.» помогает команде бережно относиться к своему состоянию —
          и превращать понимание в конкретные шаги поддержки. Короткий опрос,
          понятный светофор и деликатные подсказки: без имён и личных баллов.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <Link href="/profile" className={primaryLink}>
                <BrandIcon name="arrow-right" size={24} />
                Открыть профиль
              </Link>
              <form action={logoutAction}>
                <button type="submit" className={secondaryLink}>
                  <BrandIcon name="logout" size={24} />
                  Выйти
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/team/new" className={primaryLink}>
                <BrandIcon name="plus" size={24} />
                Создать команду
              </Link>
              <Link href="/login" className={secondaryLink}>
                <BrandIcon name="arrow-right" size={24} />
                Войти
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="animate-rise relative grid items-center gap-6 rounded-3xl bg-brand-surface p-6 shadow-[var(--shadow-card)] sm:grid-cols-2">
        <HumanScene
          scene="welcome"
          title="Сотрудники и руководитель вместе заботятся о состоянии команды"
          className="mx-auto h-56 w-full max-w-sm"
        />
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl">Осмысленная забота вместо разовых проверок</h2>
          <p className="text-base text-brand-indigo/80">
            Мы помогаем не просто замечать, что происходит, а понимать, что с этим
            делать. Команда отвечает честнее, когда знает: личные ответы остаются
            приватными, а руководитель видит только общую картину.
          </p>
          <ul className="flex flex-col gap-2 text-base text-brand-indigo/80">
            <li className="flex items-center gap-3">
              <BrandIcon name="check" size={24} />
              3–5 минут на опрос
            </li>
            <li className="flex items-center gap-3">
              <BrandIcon name="check" size={24} />
              Агрегаты только при 4+ ответивших
            </li>
            <li className="flex items-center gap-3">
              <BrandIcon name="check" size={24} />
              Псевдонимы вместо имён
            </li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="features" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 id="features" className="text-2xl">
            Что внутри
          </h2>
          <p className="max-w-2xl text-base text-brand-indigo/70">
            Четыре части сервиса, которые работают вместе: замечать, понимать,
            поддерживать и действовать.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {features.map((feature, index) => (
            <article
              key={feature.title}
              className="animate-rise flex flex-col gap-3 rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-brand-blue/15">
                <BrandIcon name={feature.icon} size={40} />
              </span>
              <h3 className="text-lg">{feature.title}</h3>
              <p className="text-sm text-brand-indigo/70">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 id="how" className="text-2xl">
            Как это работает
          </h2>
          <p className="max-w-2xl text-base text-brand-indigo/70">
            Три простых шага — от знакомства до первых бережных действий.
          </p>
        </div>

        <ol className="grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="animate-rise flex flex-col gap-3 rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)]"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <span className="flex items-center gap-3">
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-violet/15">
                  <BrandIcon name={step.icon} size={28} />
                </span>
                <span className="font-heading text-lg text-brand-indigo/40">
                  {index + 1}
                </span>
              </span>
              <h3 className="text-lg">{step.title}</h3>
              <p className="text-sm text-brand-indigo/70">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="relative overflow-hidden rounded-3xl bg-brand-indigo px-6 py-10 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
        >
          <BrandIcon
            name="sparkle"
            size={28}
            className="absolute left-6 top-6 opacity-70"
          />
          <BrandIcon
            name="sparkle"
            size={20}
            className="absolute right-10 bottom-8 opacity-60"
          />
        </div>
        <div className="relative flex flex-col items-center gap-4">
          <h2 className="text-2xl text-brand-surface">Начни с маленького шага</h2>
          <p className="max-w-xl text-base text-brand-surface/80">
            Создай команду за пару минут. Первый опрос можно запустить, как только
            приглашение примет хотя бы один человек.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={user ? "/profile" : "/team/new"}
              className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-surface px-6 py-3 text-base font-medium text-brand-indigo transition-transform hover:-translate-y-0.5"
            >
              <BrandIcon name={user ? "arrow-right" : "plus"} size={24} />
              {user ? "Открыть профиль" : "Создать команду"}
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-brand-surface/40 px-6 py-3 text-base font-medium text-brand-surface transition-transform hover:-translate-y-0.5"
            >
              <BrandIcon name="arrow-right" size={24} />
              Войти
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
