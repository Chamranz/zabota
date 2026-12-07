import Image from "next/image";

/**
 * Брендовая графика из `public/brand/`. Три помощника по назначению:
 * `BrandAnimal` — аватары-животные (наборы псевдонимов), `BrandIcon` — иконки
 * кнопок и интерфейса, `BrandIllustration` — мини-иллюстрации пустых состояний.
 * Декоративные (без alt) помечаются aria-hidden.
 */

export function BrandAnimal({
  name,
  alt = "",
  size = 56,
  className,
}: {
  name: string;
  alt?: string;
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={`/brand/animals/${name}.png`}
      alt={alt}
      width={size}
      height={size}
      aria-hidden={alt === ""}
      className={className}
    />
  );
}

export function BrandIcon({
  name,
  alt = "",
  size = 24,
  className,
}: {
  name: string;
  alt?: string;
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={`/brand/icons/ui/${name}.png`}
      alt={alt}
      width={size}
      height={size}
      aria-hidden={alt === ""}
      className={className}
    />
  );
}

export function BrandIllustration({
  name,
  alt = "",
  size = 160,
  className,
}: {
  name: string;
  alt?: string;
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={`/brand/illustrations/${name}.png`}
      alt={alt}
      width={size}
      height={size}
      aria-hidden={alt === ""}
      className={className}
    />
  );
}
