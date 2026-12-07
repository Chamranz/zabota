import Link from "next/link";
import { BrandArcs } from "@/components/brand/brand-arcs";
import { BrandAnimal, BrandIcon } from "@/components/brand/brand-image";

const statuses = [
  { label: "Зелёная зона", className: "bg-status-green" },
  { label: "Жёлтая зона", className: "bg-status-yellow" },
  { label: "Красная зона", className: "bg-status-red" },
];

const heroAnimals = ["otter", "owl", "fox", "hare", "bear", "hedgehog"];

export default function HomePage() {
  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-col gap-10 overflow-hidden px-4 py-16">
      <BrandArcs className="pointer-events-none absolute -top-6 right-0 h-64 w-[520px] max-w-[80%] opacity-80" />

      <header className="relative flex flex-col gap-3">
        <p className="text-caption text-brand-indigo/60">Забота о команде</p>
        <h1 className="text-4xl sm:text-5xl">Забота.</h1>
        <p className="max-w-2xl text-lg text-brand-indigo/80">
          Замечать важное. Действовать вовремя.
        </p>
      </header>

      <div className="relative flex flex-wrap items-center gap-3">
        <Link
          href="/team/new"
          className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-indigo px-6 py-3 text-base font-medium text-brand-surface shadow-[var(--shadow-card)]"
        >
          <BrandIcon name="plus" size={22} />
          Создать команду
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-brand-indigo/20 bg-brand-surface px-6 py-3 text-base font-medium text-brand-indigo shadow-[var(--shadow-card)]"
        >
          <BrandIcon name="arrow-right" size={22} />
          Войти
        </Link>
      </div>

      <section
        aria-label="Псевдонимы команды"
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]"
      >
        {heroAnimals.map((animal) => (
          <BrandAnimal key={animal} name={animal} size={64} />
        ))}
      </section>

      <section className="rounded-2xl bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Понятный светофор состояния команды</h2>
        <p className="mt-2 text-base text-brand-indigo/80">
          Цвет команды и её слабые направления — без имён. Статусы всегда
          дублируются текстом, а личный результат виден только тебе.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {statuses.map((status) => (
            <span
              key={status.label}
              className="inline-flex items-center gap-2 rounded-lg border border-brand-indigo/10 px-4 py-2 text-sm"
            >
              <span
                aria-hidden="true"
                className={`size-3 rounded-full ${status.className}`}
              />
              {status.label}
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}
