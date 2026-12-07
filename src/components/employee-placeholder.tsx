import Link from "next/link";
import { BrandIllustration } from "@/components/brand/brand-image";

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
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-14">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{eyebrow}</p>
        <h1 className="text-4xl">{title}</h1>
        <p className="text-base text-brand-indigo/80">{description}</p>
      </header>

      <section className="flex flex-col items-center gap-4 rounded-2xl bg-brand-surface p-8 text-center shadow-[var(--shadow-card)]">
        <BrandIllustration name="empty-otter" size={180} />
        <p className="text-base">
          Экран появится в следующих задачах. Сейчас важно, что без согласия он
          недоступен.
        </p>
        <Link href="/profile" className="inline-block text-base underline">
          Вернуться в профиль
        </Link>
      </section>
    </main>
  );
}
