"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandIcon } from "./brand-image";

export interface NavItem {
  href: string;
  label: string;
  /** Имя UI-иконки из public/brand/icons/ui. */
  icon: string;
  /** Точка-индикатор (например, идёт незаполненный опрос). */
  badge?: boolean;
}

/**
 * Верхние вкладки навигации. Состав вкладок приходит с сервера (по роли и
 * согласию), активная определяется по текущему пути. На узком экране вкладки
 * прокручиваются по горизонтали.
 */
export function MainNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Основная навигация" className="-mx-1 w-full overflow-x-auto sm:w-auto">
      <ul className="flex items-center gap-1 px-1">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand-indigo/10 text-brand-indigo"
                    : "text-brand-indigo/70 hover:bg-brand-indigo/5 hover:text-brand-indigo"
                }`}
              >
                <BrandIcon name={item.icon} size={22} />
                {item.label}
                {item.badge ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 size-2 rounded-full bg-brand-orange"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
