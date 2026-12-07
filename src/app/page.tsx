import Link from "next/link";
import { BrandArcs } from "@/components/brand/brand-arcs";
import { Logo } from "@/components/brand/logo";

const statuses = [
  { label: "Зелёная зона", className: "bg-status-green" },
  { label: "Жёлтая зона", className: "bg-status-yellow" },
  { label: "Красная зона", className: "bg-status-red" },
];

export default function HomePage() {
  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-8 overflow-hidden px-4 py-12">
      <BrandArcs className="pointer-events-none absolute -top-4 right-0 h-52 w-[420px] max-w-[80%] opacity-70" />

      <Link href="/" className="relative w-fit" aria-label="Забота.">
        <Logo />
      </Link>

      <header className="relative flex flex-col gap-2">
        <p className="text-caption text-brand-indigo/60">MVP · каркас проекта</p>
        <h1 className="text-3xl sm:text-4xl">Забота.</h1>
        <p className="max-w-xl text-base text-brand-indigo/80">
          Замечать важное. Действовать вовремя.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/team/new"
          className="min-h-11 rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
        >
          Создать команду
        </Link>
        <Link
          href="/login"
          className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
        >
          Войти
        </Link>
      </div>

      <section className="rounded-lg bg-brand-surface p-6 shadow-[var(--shadow-card)]">
        <h2 className="text-xl">Дизайн-токены подключены</h2>
        <p className="mt-2 text-base text-brand-indigo/80">
          Палитра, типографика и скругления взяты из брендбука. Статусы светофора
          всегда дублируются текстом.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {statuses.map((status) => (
            <span
              key={status.label}
              className="inline-flex items-center gap-2 rounded-md border border-brand-indigo/10 px-3 py-2 text-sm"
            >
              <span
                aria-hidden="true"
                className={`size-3 rounded-full ${status.className}`}
              />
              {status.label}
            </span>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
          >
            Основная кнопка
          </button>
          <button
            type="button"
            className="min-h-11 rounded-md border border-brand-indigo/20 bg-brand-surface px-5 py-3 text-base font-medium text-brand-indigo"
          >
            Вторичная кнопка
          </button>
        </div>
      </section>

      <footer className="text-sm text-brand-indigo/60">
        Дальше: схема Prisma, скоринг, аутентификация и экраны MVP.
      </footer>
    </main>
  );
}
