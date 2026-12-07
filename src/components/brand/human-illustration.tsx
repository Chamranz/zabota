/**
 * Человекоцентричные иллюстрации «Забота.» — плавные фигуры людей в мягком
 * плоском стиле бренда (скруглённые формы, палитра синий/фиолетовый/оранжевый,
 * точки изменений, без сердец). Применяются при знакомстве с продуктом и в
 * пояснении сценариев: главная, пустые состояния, подсказки.
 *
 * Декоративные сцены помечаются aria-hidden; если передан `title`, сцена
 * получает роль img с подписью.
 */

import type { ReactNode } from "react";

type Scene = "welcome" | "survey" | "support" | "team";

function Person({
  x,
  y,
  scale = 1,
  shirt,
  hair = "#202944",
  skin = "#F3D2B3",
  flip = false,
  wave = false,
}: {
  x: number;
  y: number;
  scale?: number;
  shirt: string;
  hair?: string;
  skin?: string;
  flip?: boolean;
  wave?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      {/* Ноги */}
      <rect x="-14" y="72" width="11" height="48" rx="5.5" fill="#202944" />
      <rect x="4" y="72" width="11" height="48" rx="5.5" fill="#202944" />
      {/* Корпус */}
      <path
        d="M -26 26 C -26 8 -14 0 0 0 C 14 0 26 8 26 26 L 26 80 C 26 86 22 90 16 90 L -16 90 C -22 90 -26 86 -26 80 Z"
        fill={shirt}
      />
      {/* Левая рука */}
      <rect x="-40" y="22" width="12" height="54" rx="6" fill={shirt} />
      {/* Правая рука (опущена или приподнята) */}
      {wave ? (
        <g transform="rotate(-38 34 26)">
          <rect x="28" y="18" width="12" height="54" rx="6" fill={shirt} />
          <circle cx="34" cy="14" r="7" fill={skin} />
        </g>
      ) : (
        <rect x="28" y="22" width="12" height="54" rx="6" fill={shirt} />
      )}
      {/* Шея */}
      <rect x="-7" y="-14" width="14" height="16" rx="6" fill={skin} />
      {/* Голова */}
      <circle cx="0" cy="-30" r="22" fill={skin} />
      {/* Волосы */}
      <path
        d="M -22 -34 C -24 -58 24 -58 22 -34 C 22 -46 12 -52 0 -52 C -12 -52 -22 -46 -22 -34 Z"
        fill={hair}
      />
      {/* Лицо */}
      <circle cx="-8" cy="-30" r="2.4" fill="#202944" />
      <circle cx="8" cy="-30" r="2.4" fill="#202944" />
      <path d="M -6 -22 Q 0 -17 6 -22" stroke="#202944" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
}

const SCENES: Record<Scene, () => ReactNode> = {
  welcome: () => (
    <>
      <ellipse cx="200" cy="250" rx="150" ry="34" fill="#A283E2" opacity="0.18" />
      <path d="M 60 60 C 150 10 320 20 360 90" stroke="#859AFF" strokeWidth="4" strokeLinecap="round" opacity="0.4" fill="none" />
      <Person x={140} y={150} scale={0.86} shirt="#859AFF" />
      <Person x={262} y={150} scale={0.86} shirt="#A283E2" flip />
      <circle cx="352" cy="86" r="8" fill="#FF963F" />
      <circle cx="70" cy="66" r="6" fill="#FF963F" opacity="0.8" />
    </>
  ),
  survey: () => (
    <>
      <ellipse cx="210" cy="252" rx="150" ry="34" fill="#859AFF" opacity="0.16" />
      <Person x={150} y={150} scale={0.9} shirt="#A283E2" wave />
      {/* Карточка опроса */}
      <g transform="translate(250 120)">
        <rect x="0" y="0" width="118" height="132" rx="20" fill="#FFFFFF" stroke="#859AFF" strokeWidth="3" />
        <rect x="20" y="24" width="78" height="10" rx="5" fill="#A283E2" />
        <rect x="20" y="46" width="60" height="10" rx="5" fill="#859AFF" />
        <rect x="20" y="68" width="78" height="10" rx="5" fill="#C9C4E6" />
        <circle cx="26" cy="104" r="6" fill="#FF963F" />
        <circle cx="48" cy="104" r="6" fill="#C9C4E6" />
        <circle cx="70" cy="104" r="6" fill="#C9C4E6" />
      </g>
    </>
  ),
  support: () => (
    <>
      <ellipse cx="200" cy="252" rx="150" ry="34" fill="#A283E2" opacity="0.18" />
      <path d="M 96 96 C 160 60 250 60 306 96" stroke="#859AFF" strokeWidth="4" strokeLinecap="round" opacity="0.45" fill="none" />
      <Person x={136} y={150} scale={0.86} shirt="#859AFF" />
      <Person x={266} y={150} scale={0.86} shirt="#FF963F" hair="#4A3B6B" flip wave />
      <circle cx="306" cy="92" r="8" fill="#FF963F" />
      <circle cx="96" cy="92" r="6" fill="#859AFF" />
    </>
  ),
  team: () => (
    <>
      <ellipse cx="200" cy="256" rx="160" ry="34" fill="#859AFF" opacity="0.16" />
      <Person x={90} y={156} scale={0.74} shirt="#859AFF" />
      <Person x={200} y={140} scale={0.8} shirt="#A283E2" />
      <Person x={310} y={156} scale={0.74} shirt="#FF963F" hair="#4A3B6B" flip />
      <circle cx="200" cy="44" r="9" fill="#FF963F" />
    </>
  ),
};

export function HumanScene({
  scene,
  className,
  title,
}: {
  scene: Scene;
  className?: string;
  title?: string;
}) {
  const draw = SCENES[scene];

  return (
    <svg
      viewBox="0 0 400 300"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid meet"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {draw()}
    </svg>
  );
}
