import { BrandArcs } from "./brand-arcs";
import { BrandAvatar } from "./brand-image";

/**
 * Декоративный фон «Забота.»: мягкие модульные формы в градиенте, кистевые
 * дуги и разреженные тематические узоры (природа/космос). Слой всегда
 * `aria-hidden` и `pointer-events-none`, лежит под контентом и не перекрывает
 * текст и диагностические данные.
 *
 * В отличие от прежнего использования дуг, `overflow-hidden` стоит на самом
 * декоративном слое (скруглённые края), а SVG вписывается без «полосок» —
 * формы и дуги не усекаются контейнером `main`.
 */

type MotifKind = "animal" | "nature" | "space";

interface Motif {
  kind: MotifKind;
  name: string;
  top: string;
  left: string;
  size: number;
  rotate?: number;
}

const DEFAULT_MOTIFS: Motif[] = [
  { kind: "nature", name: "leaf", top: "10%", left: "4%", size: 44, rotate: -12 },
  { kind: "space", name: "star", top: "6%", left: "82%", size: 34 },
  { kind: "nature", name: "mountain", top: "42%", left: "2%", size: 52, rotate: 6 },
  { kind: "space", name: "planet", top: "70%", left: "8%", size: 46 },
  { kind: "nature", name: "sprout", top: "88%", left: "78%", size: 40, rotate: 10 },
  { kind: "space", name: "moon", top: "58%", left: "92%", size: 38 },
  { kind: "nature", name: "cloud", top: "24%", left: "88%", size: 40 },
  { kind: "space", name: "orbit", top: "82%", left: "40%", size: 36 },
];

/** Мягкие модульные формы и градиентные акценты (чистый SVG, без ассетов). */
export function BrandShapes({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 800"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="brand-shape-1" gradientUnits="userSpaceOnUse" x1="80" y1="40" x2="460" y2="380">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#A283E2" />
        </linearGradient>
        <linearGradient id="brand-shape-2" gradientUnits="userSpaceOnUse" x1="820" y1="520" x2="1160" y2="780">
          <stop offset="0%" stopColor="#A283E2" />
          <stop offset="100%" stopColor="#859AFF" />
        </linearGradient>
        <linearGradient id="brand-shape-3" gradientUnits="userSpaceOnUse" x1="900" y1="60" x2="1140" y2="300">
          <stop offset="0%" stopColor="#859AFF" />
          <stop offset="100%" stopColor="#FF963F" />
        </linearGradient>
      </defs>

      {/* Мягкая модульная форма слева сверху. */}
      <path
        d="M 120 60 C 260 20 430 60 440 205 C 450 330 305 390 180 368 C 60 346 18 222 60 140 C 80 100 92 80 120 60 Z"
        fill="url(#brand-shape-1)"
        opacity="0.35"
      />
      {/* Модульная форма справа снизу. */}
      <path
        d="M 1160 560 C 1170 690 1050 780 900 770 C 770 762 700 660 740 560 C 780 460 920 470 1020 500 C 1100 524 1152 500 1160 560 Z"
        fill="url(#brand-shape-2)"
        opacity="0.3"
      />
      {/* Скруглённый квадрат-модуль с контуром. */}
      <rect
        x="90"
        y="520"
        width="190"
        height="190"
        rx="48"
        transform="rotate(-16 185 615)"
        stroke="url(#brand-shape-1)"
        strokeWidth="3"
        opacity="0.5"
      />
      {/* Градиентное кольцо. */}
      <circle cx="1040" cy="140" r="74" stroke="url(#brand-shape-3)" strokeWidth="3" opacity="0.45" />
      {/* Пунктирная модульная дуга. */}
      <path
        d="M 240 700 C 420 620 760 620 980 700"
        stroke="#A283E2"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 16"
        opacity="0.55"
      />
      {/* Точки изменений. */}
      <circle cx="1040" cy="140" r="9" fill="#FF963F" opacity="0.8" />
      <circle cx="240" cy="700" r="8" fill="#FF963F" opacity="0.7" />
      <circle cx="980" cy="700" r="8" fill="#FF963F" opacity="0.7" />
    </svg>
  );
}

/** Разреженные тематические узоры из фирменных ассетов (природа/космос). */
export function BrandMotifs({
  items = DEFAULT_MOTIFS,
  className,
}: {
  items?: Motif[];
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={className}>
      {items.map((item) => (
        <span
          key={`${item.kind}-${item.name}-${item.top}-${item.left}`}
          className="absolute opacity-50"
          style={{
            top: item.top,
            left: item.left,
            transform: item.rotate ? `rotate(${item.rotate}deg)` : undefined,
          }}
        >
          <BrandAvatar kind={item.kind} name={item.name} size={item.size} />
        </span>
      ))}
    </div>
  );
}

/**
 * Обёртка декоративного фона. Позиционируется внутри `relative`-родителя
 * (`absolute inset-0`), сама держит `overflow-hidden` и скругление, поэтому
 * не вылезает за пределы блока и не обрезается чужим `overflow-hidden`.
 */
export function BrandBackdrop({
  className,
  idPrefix = "brand-backdrop",
  motifs = DEFAULT_MOTIFS,
  showArcs = true,
  showShapes = true,
  showMotifs = true,
}: {
  className?: string;
  idPrefix?: string;
  motifs?: Motif[];
  showArcs?: boolean;
  showShapes?: boolean;
  showMotifs?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className ?? ""}`}
    >
      {showShapes ? <BrandShapes className="absolute inset-0 h-full w-full" /> : null}
      {showMotifs ? <BrandMotifs items={motifs} className="absolute inset-0" /> : null}
      {showArcs ? (
        <BrandArcs
          idPrefix={idPrefix}
          className="absolute -top-6 right-[-6%] h-[85%] w-[68%] max-w-[880px] opacity-70"
        />
      ) : null}
    </div>
  );
}
