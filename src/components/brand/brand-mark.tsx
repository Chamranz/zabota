/**
 * Круговой знак «Забота.» — рабочая реконструкция по брендбуку:
 * разноцветные дуги взаимодействия и оранжевая точка изменений.
 *
 * Используется в логотипе и как самостоятельный знак (иконка, аватар).
 */
export function BrandMark({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Знак «Забота.»"
      className={className}
    >
      <g fill="none" strokeWidth={5} strokeLinecap="round">
        <circle
          cx="24"
          cy="24"
          r="17"
          stroke="#859AFF"
          strokeDasharray="45 62"
          transform="rotate(-90 24 24)"
        />
        <circle
          cx="24"
          cy="24"
          r="17"
          stroke="#A283E2"
          strokeDasharray="30 77"
          transform="rotate(20 24 24)"
        />
        <circle
          cx="24"
          cy="24"
          r="17"
          stroke="#202944"
          strokeDasharray="30 77"
          transform="rotate(130 24 24)"
        />
      </g>
      <circle cx="24" cy="7.5" r="3.4" fill="#FF963F" />
    </svg>
  );
}
