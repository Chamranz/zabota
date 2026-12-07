import Link from "next/link";
import { BrandIcon } from "@/components/brand/brand-image";

/**
 * Явный индикатор «идёт опрос». Показывается сотруднику, который ещё не
 * отправил ответы в открытом окне. Ведёт прямо к анкете.
 */
export function SurveyBanner({ cycleId }: { cycleId: string | null }) {
  return (
    <section
      aria-labelledby="survey-banner"
      className="animate-rise flex flex-col gap-4 rounded-2xl border border-brand-orange/30 bg-brand-orange/10 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-3">
        <BrandIcon name="play" size={40} />
        <div>
          <h2 id="survey-banner" className="text-lg">
            Идёт опрос команды
          </h2>
          <p className="text-sm text-brand-indigo/70">
            Короткая анкета на 3–5 минут. Прогресс сохраняется автоматически.
          </p>
        </div>
      </div>

      <Link
        href={cycleId ? `/survey/${cycleId}` : "/survey"}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface transition-transform hover:-translate-y-0.5"
      >
        Пройти опрос
      </Link>
    </section>
  );
}
