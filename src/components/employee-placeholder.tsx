import Link from "next/link";

export function EmployeePlaceholder({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{eyebrow}</p>
        <h1 className="text-3xl">{title}</h1>
        <p className="text-base text-brand-indigo/80">{description}</p>
      </header>

      <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
        <p className="text-base">
          Экран появится в следующих задачах. Сейчас важно, что без согласия он
          недоступен.
        </p>
        <Link href="/profile" className="mt-4 inline-block text-base underline">
          Вернуться в профиль
        </Link>
      </section>
    </main>
  );
}
