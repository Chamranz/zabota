import Image from "next/image";

/**
 * Основной логотип «Забота.» — словесный знак с градиентным росчерком на «З»
 * и оранжевой точкой на конце (из брендбука). Рендерится изображением, чтобы
 * сохранить фирменный рисунок надписи; масштабируется по высоте.
 */
export function Logo({ height = 30, className }: { height?: number; className?: string }) {
  const width = Math.round(height * (644 / 163));

  return (
    <Image
      src="/brand/logo.png"
      alt="Забота."
      width={width}
      height={height}
      priority
      className={className}
    />
  );
}
