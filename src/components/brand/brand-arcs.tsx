/**
 * Фирменные волны «Забота.» — жирные динамичные дуги с градиентом и оранжевой
 * точкой изменений на конце. Декоративная графика для герой-блоков.
 *
 * Дуги не перекрывают текст и диагностические данные: компонент подкладывается
 * фоном (aria-hidden, pointer-events-none). Градиенты — только на крупной
 * декоративной графике (по брендбуку).
 */
export function BrandArcs({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 240"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="brand-arc-a" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="55%" stopColor="#A283E2" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
        <linearGradient id="brand-arc-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A283E2" />
          <stop offset="60%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
      </defs>

      <path
        d="M-30 205 C 110 55, 330 35, 620 150"
        stroke="url(#brand-arc-a)"
        strokeWidth="36"
        strokeLinecap="round"
      />
      <path
        d="M-30 240 C 140 150, 350 130, 620 212"
        stroke="url(#brand-arc-b)"
        strokeWidth="26"
        strokeLinecap="round"
        opacity="0.85"
      />
      <circle cx="560" cy="148" r="15" fill="#FF963F" />
    </svg>
  );
}
