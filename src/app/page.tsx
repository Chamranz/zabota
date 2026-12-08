import Link from "next/link";
import { BrandArcs } from "@/components/brand/brand-arcs";
import { BrandMotifs } from "@/components/brand/brand-backdrop";
import { BrandIcon } from "@/components/brand/brand-image";
import { LogoAlt } from "@/components/brand/logo";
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

/**
 * Космические мотивы: декор по краям фона главной (aria-hidden). Держим их у
 * граней контента, чтобы не спорить с текстом и карточками.
 */
const spaceMotifs = [
  { kind: "space" as const, name: "constellation", top: "3%", left: "44%", size: 48 },
  { kind: "space" as const, name: "star", top: "4%", left: "88%", size: 32 },
  { kind: "space" as const, name: "planet", top: "12%", left: "73%", size: 58 },
  { kind: "space" as const, name: "moon", top: "33%", left: "94%", size: 44 },
  { kind: "space" as const, name: "comet", top: "50%", left: "3%", size: 54, rotate: -12 },
  { kind: "space" as const, name: "rocket", top: "72%", left: "6%", size: 44, rotate: 10 },
  { kind: "space" as const, name: "orbit", top: "84%", left: "90%", size: 50 },
  { kind: "space" as const, name: "star", top: "92%", left: "48%", size: 26 },
];

const primaryLink =
  "inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-surface px-6 py-3 text-base font-medium text-brand-indigo shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5";
const secondaryLink =
  "inline-flex min-h-12 items-center gap-2 rounded-lg border border-brand-surface/40 px-6 py-3 text-base font-medium text-brand-surface transition-transform hover:-translate-y-0.5";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="relative flex-1 overflow-hidden bg-brand-indigo text-brand-surface">
      {/* Декоративный слой: три крупные дуги (одна со спиралью и кольцом) и космос. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <BrandArcs
          idPrefix="home-arcs"
          className="absolute -right-[12%] -top-16 h-[78%] w-[92%] max-w-[1400px] opacity-60"
        />
        <BrandMotifs items={spaceMotifs} className="absolute inset-0 opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-brand-indigo/80" />
      </div>

      {/* Герой: альтернативный логотип-знак, слоган и входные действия. */}
      <section className="relative mx-auto w-full max-w-6xl px-6 pt-20 pb-16 sm:pt-28 sm:pb-20">
        <LogoAlt height={160} className="w-auto" />

        <h1 className="mt-8 max-w-4xl text-4xl sm:text-6xl">
          Замечать важное.
          <br />
          Действовать вовремя.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-brand-surface/80">
          «Забота.» помогает команде бережно относиться к своему состоянию — и
          превращать понимание в конкретные шаги поддержки. Короткий опрос,
          понятный светофор и деликатные подсказки: без имён и личных баллов.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-3">
          {user ? (
            <Link href="/profile" className={primaryLink}>
              <BrandIcon name="arrow-right" size={24} />
              Открыть профиль
            </Link>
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
      </section>

      {/* Что внутри: четыре крупные карточки во всю ширину. */}
      <section
        aria-labelledby="features"
        className="relative mx-auto w-full max-w-6xl px-6 pb-16"
      >
        <h2 id="features" className="text-3xl sm:text-4xl">
          Что внутри
        </h2>
        <p className="mt-3 max-w-2xl text-base text-brand-surface/70">
          Четыре части сервиса, которые работают вместе: замечать, понимать,
          поддерживать и действовать.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <article
              key={feature.title}
              className="animate-rise flex flex-col gap-4 rounded-3xl bg-brand-surface p-7 text-brand-indigo shadow-[var(--shadow-card)] transition-transform hover:-translate-y-1"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span className="inline-flex size-20 items-center justify-center rounded-2xl bg-brand-blue/15">
                <BrandIcon name={feature.icon} size={56} />
              </span>
              <h3 className="text-xl">{feature.title}</h3>
              <p className="text-base text-brand-indigo/70">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Как это работает: три крупных шага. */}
      <section
        aria-labelledby="how"
        className="relative mx-auto w-full max-w-6xl px-6 pb-20"
      >
        <h2 id="how" className="text-3xl sm:text-4xl">
          Как это работает
        </h2>
        <p className="mt-3 max-w-2xl text-base text-brand-surface/70">
          Три простых шага — от знакомства до первых бережных действий.
        </p>

        <ol className="mt-8 grid gap-5 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="animate-rise flex flex-col gap-4 rounded-3xl border border-brand-surface/15 bg-brand-surface/5 p-7"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <span className="flex items-center gap-4">
                <span className="inline-flex size-16 items-center justify-center rounded-full bg-brand-violet/25">
                  <BrandIcon name={step.icon} size={36} />
                </span>
                <span className="font-heading text-3xl text-brand-orange">
                  {index + 1}
                </span>
              </span>
              <h3 className="text-xl">{step.title}</h3>
              <p className="text-base text-brand-surface/75">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Нижняя панель-CTA — в основном лавандовом цвете страницы. */}
      <section className="relative mx-auto w-full max-w-6xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-3xl bg-brand-lavender px-6 py-12 text-center text-brand-indigo shadow-[var(--shadow-card)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60"
          >
            <BrandIcon
              name="sparkle"
              size={28}
              className="absolute left-8 top-8 opacity-70"
            />
            <BrandIcon
              name="sparkle"
              size={20}
              className="absolute right-12 bottom-10 opacity-60"
            />
          </div>
          <div className="relative flex flex-col items-center gap-5">
            <h2 className="text-3xl text-brand-indigo sm:text-4xl">
              Начни с маленького шага
            </h2>
            <p className="max-w-xl text-base text-brand-indigo/80">
              Создай команду за пару минут. Первый опрос можно запустить, как
              только приглашение примет хотя бы один человек.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user ? "/profile" : "/team/new"}
                className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-indigo px-6 py-3 text-base font-medium text-brand-surface transition-transform hover:-translate-y-0.5"
              >
                <BrandIcon name={user ? "arrow-right" : "plus"} size={24} />
                {user ? "Открыть профиль" : "Создать команду"}
              </Link>
              {user ? null : (
                <Link
                  href="/login"
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-brand-indigo/25 px-6 py-3 text-base font-medium text-brand-indigo transition-transform hover:-translate-y-0.5"
                >
                  <BrandIcon name="arrow-right" size={24} />
                  Войти
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
