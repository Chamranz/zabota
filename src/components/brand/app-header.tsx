import Link from "next/link";
import { Logo } from "./logo";

/**
 * Общий хедер приложения: фирменный логотип на каждой странице, кликабельный
 * и ведущий на главную. Держим его в корневом layout, чтобы знак был везде.
 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-brand-indigo/10 bg-brand-surface">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" aria-label="Забота. — на главную" className="inline-flex items-center">
          <Logo height={30} />
        </Link>
      </div>
    </header>
  );
}
