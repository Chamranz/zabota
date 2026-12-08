import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { getActorContext } from "@/server/auth/actor";
import { getCurrentUser } from "@/server/auth/current-user";
import { getConsentState } from "@/server/consent/service";
import { getSurveyIndicator } from "@/server/survey/service";
import { BrandIcon } from "./brand-image";
import { Logo } from "./logo";
import { MainNav, type NavItem } from "./main-nav";

/**
 * Общий хедер приложения: фирменный логотип (кликабельный), верхние вкладки и
 * кнопка «Выйти» для вошедших. Состав вкладок зависит от роли и согласия.
 * Держим его в корневом layout, чтобы знак и навигация были на каждой странице.
 *
 * Раскладка:
 * - десктоп — одна строка: логотип слева, вкладки по центру, «Выйти» справа;
 * - мобильный — первая строка логотип + «Выйти», навигация — отдельной
 *   прокручиваемой строкой (без «раздувания» панели).
 */
export async function AppHeader() {
  const user = await getCurrentUser();

  const items: NavItem[] = [];

  if (user) {
    const [actor, consent, indicator] = await Promise.all([
      getActorContext(user.id),
      getConsentState(user.id),
      getSurveyIndicator(user.id),
    ]);

    if (consent.access.allowed) {
      items.push(
        { href: "/survey", label: "Опрос", icon: "play", badge: indicator.pending },
        { href: "/result", label: "Результат", icon: "chart" },
        { href: "/tests", label: "Тесты", icon: "compass" },
      );
    }

    if (actor?.role === "LEADER") {
      items.push(
        { href: "/team", label: "Команда", icon: "team" },
        { href: "/leader", label: "Руководителю", icon: "hand-heart" },
      );
    }

    items.push({ href: "/profile", label: "Профиль", icon: "user" });
  }

  return (
    <header className="sticky top-0 z-30 w-full border-b border-brand-indigo/10 bg-brand-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:flex-nowrap">
        <Link
          href="/"
          aria-label="Забота. — на главную"
          className="order-1 inline-flex w-fit shrink-0 items-center"
        >
          <Logo height={32} />
        </Link>

        {user ? (
          <form action={logoutAction} className="order-2 ml-auto shrink-0 sm:order-3 sm:ml-0">
            <button
              type="submit"
              className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-lg border border-brand-indigo/20 bg-brand-surface px-4 py-2 text-sm font-medium text-brand-indigo hover:bg-brand-indigo/5"
            >
              <BrandIcon name="logout" size={40} />
              Выйти
            </button>
          </form>
        ) : null}

        {items.length > 0 ? (
          <MainNav items={items} className="order-3 w-full sm:order-2 sm:w-auto sm:flex-1" />
        ) : null}
      </div>
    </header>
  );
}
