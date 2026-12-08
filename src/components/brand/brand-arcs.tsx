/**
 * Фирменные дуги «Забота.» — три крупных «кистевых» мазка (замкнутые контуры с
 * заливкой, сужающиеся к концам) с линейным градиентом синий → фиолетовый →
 * оранжевый. Верхняя дуга заканчивается спиралью с одним кольцом — «точка
 * изменений» превращается в виток орбиты.
 *
 * Декоративная графика: aria-hidden, не перекрывает текст. Градиенты — только
 * на крупной декоративной графике (по брендбуку). По умолчанию кадр вписывается
 * без обрезки (`preserveAspectRatio="xMidYMid meet"`), поэтому дуги не «режутся»
 * краями контейнера. id градиентов изолируются через `idPrefix`.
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
        <linearGradient id={gradA} gradientUnits="userSpaceOnUse" x1="40" y1="560" x2="1150" y2="120">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="52%" stopColor="#A283E2" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
        <linearGradient id={gradB} gradientUnits="userSpaceOnUse" x1="60" y1="630" x2="1160" y2="360">
          <stop offset="0%" stopColor="#A283E2" />
          <stop offset="58%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
        <linearGradient id={gradC} gradientUnits="userSpaceOnUse" x1="120" y1="380" x2="820" y2="210">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#A283E2" />
        </linearGradient>
      </defs>

      {/* Верхняя дуга: самая крупная, тянется от нижнего левого края к правому верху. */}
      <path
        d="M 40 560 C 340 300 820 150 1150 120 C 800 210 380 360 40 560 Z"
        fill={`url(#${gradA})`}
      />
      {/* Средняя дуга: спокойнее, ниже. */}
      <path
        d="M 60 630 C 380 500 820 430 1160 360 C 800 490 360 560 60 630 Z"
        fill={`url(#${gradB})`}
        opacity="0.92"
      />
      {/* Нижняя акцентная дуга: короткая и толстая. */}
      <path
        d="M 120 380 C 330 250 590 205 820 220 C 590 262 350 312 120 380 Z"
        fill={`url(#${gradC})`}
        opacity="0.88"
      />

      {/* Спираль на конце верхней дуги — виток орбиты. */}
      <path
        d="M 1150 120 C 1172 108 1192 130 1182 152 C 1168 182 1124 172 1120 140 C 1116 108 1162 96 1190 124"
        stroke="#FF963F"
        strokeWidth="9"
        strokeLinecap="round"
        fill="none"
      />
      {/* Одно кольцо вокруг спирали. */}
      <circle cx="1150" cy="140" r="42" stroke="#FF963F" strokeWidth="4" fill="none" opacity="0.85" />

      {/* Точки изменений на концах мазков. */}
      <circle cx="1160" cy="360" r="16" fill="#FF963F" />
      <circle cx="820" cy="220" r="10" fill="#FF963F" opacity="0.9" />

      {/* Космические акценты: орбита и звёзды. */}
      <ellipse cx="300" cy="250" rx="120" ry="46" stroke="#859AFF" strokeWidth="3" fill="none" opacity="0.55" transform="rotate(-18 300 250)" />
      <circle cx="300" cy="250" r="12" fill="#A283E2" opacity="0.85" />
      <circle cx="640" cy="150" r="7" fill="#FFFFFF" opacity="0.9" />
      <circle cx="520" cy="430" r="6" fill="#FFFFFF" opacity="0.8" />
      <circle cx="980" cy="240" r="5" fill="#FFFFFF" opacity="0.7" />
    </svg>
  );
}
