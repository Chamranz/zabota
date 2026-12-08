import Image from "next/image";

/**
 * Основной логотип «Забота.» — словесный знак с градиентным росчерком на «З»
 * и оранжевой точкой на конце (из брендбука). Рендерится изображением, чтобы
 * сохранить фирменный рисунок надписи; масштабируется по высоте.
 *
 * Используется только в хедере, в одном экземпляре на страницу.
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

/**
 * Альтернативный логотип-знак «Забота.» — градиентная орбита с тремя узлами
 * (синий / фиолетовый / оранжевый). Вспомогательный носитель: используется на
 * главной вместо словесного знака. Пропорции 531×311 сохраняются, изображение
 * не растягивается.
 */
export function LogoAlt({ height = 132, className }: { height?: number; className?: string }) {
  const width = Math.round(height * (531 / 311));

  return (
    <Image
      src="/brand/logo-alt.png"
      alt="Забота."
      width={width}
      height={height}
      priority
      className={className}
    />
  );
}
