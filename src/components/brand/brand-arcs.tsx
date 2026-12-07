/**
 * Фирменные дуги «Забота.» — декоративная графика для герой-блоков.
 *
 * Дуги не перекрывают текст и диагностические данные: компонент
 * подкладывается фоном (aria-hidden, pointer-events-none).
 */
export function BrandArcs({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 240"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M-10 210 C 70 70, 210 40, 410 120"
        stroke="#859AFF"
        strokeWidth="12"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d="M20 235 C 110 130, 250 105, 420 175"
        stroke="#A283E2"
        strokeWidth="12"
        strokeLinecap="round"
        opacity="0.4"
      />
      <circle cx="352" cy="66" r="9" fill="#FF963F" />
    </svg>
  );
}
