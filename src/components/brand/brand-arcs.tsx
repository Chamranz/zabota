/**
 * Фирменные дуги «Забота.» — эстетичные «кистевые» мазки, а не однотонные
 * полоски. Каждый мазок — замкнутый контур (заливка), сужающийся к концам,
 * с линейным градиентом синий → фиолетовый → оранжевый. Оранжевые точки —
 * «точки изменений» на концах мазков.
 *
 * Декоративная графика: aria-hidden, не перекрывает текст. Градиенты — только
 * на крупной декоративной графике (по брендбуку). По умолчанию кадр вписывается
 * без обрезки (`preserveAspectRatio="xMidYMid meet"`), поэтому дуги не «режутся»
 * краями контейнера.
 */
export function BrandArcs({
  className,
  preserveAspectRatio = "xMidYMid meet",
  idPrefix = "brand-arc",
}: {
  className?: string;
  preserveAspectRatio?: string;
  /** Префикс id градиентов, чтобы избежать конфликтов при нескольких экземплярах. */
  idPrefix?: string;
}) {
  const gradA = `${idPrefix}-grad-a`;
  const gradB = `${idPrefix}-grad-b`;
  const gradC = `${idPrefix}-grad-c`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 640"
      fill="none"
      className={className}
      preserveAspectRatio={preserveAspectRatio}
    >
      <defs>
        <linearGradient id={gradA} gradientUnits="userSpaceOnUse" x1="60" y1="540" x2="1160" y2="170">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="52%" stopColor="#A283E2" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
        <linearGradient id={gradB} gradientUnits="userSpaceOnUse" x1="40" y1="620" x2="1150" y2="340">
          <stop offset="0%" stopColor="#A283E2" />
          <stop offset="58%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
        <linearGradient id={gradC} gradientUnits="userSpaceOnUse" x1="140" y1="320" x2="680" y2="230">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#A283E2" />
        </linearGradient>
      </defs>

      {/* Основной мазок: толстый, сужается к обоим концам. */}
      <path
        d="M 60 540 C 380 300 780 200 1160 170 C 800 240 400 350 60 540 Z"
        fill={`url(#${gradA})`}
      />
      {/* Второй мазок: чуть ниже, спокойнее. */}
      <path
        d="M 40 620 C 360 480 780 420 1150 340 C 800 460 380 520 40 620 Z"
        fill={`url(#${gradB})`}
        opacity="0.9"
      />
      {/* Акцентный мазок сверху. */}
      <path
        d="M 140 320 C 300 230 500 200 680 230 C 500 250 320 270 140 320 Z"
        fill={`url(#${gradC})`}
        opacity="0.85"
      />
      {/* Короткий тёплый штрих. */}
      <path
        d="M 200 470 C 300 430 420 420 520 440 C 420 456 300 462 200 470 Z"
        fill="#FF963F"
        opacity="0.75"
      />

      {/* Точки изменений на концах мазков. */}
      <circle cx="1160" cy="170" r="18" fill="#FF963F" />
      <circle cx="1150" cy="340" r="11" fill="#FF963F" opacity="0.9" />
      <circle cx="680" cy="230" r="9" fill="#FF963F" />
      <circle cx="520" cy="440" r="7" fill="#FF963F" opacity="0.85" />
    </svg>
  );
}
