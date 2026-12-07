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
  size = 64,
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

export function BrandAvatar({
  kind,
  name,
  alt = "",
  size = 48,
  className,
}: {
  kind: "animal" | "nature" | "space";
  name: string;
  alt?: string;
  size?: number;
  className?: string;
}) {
  const dir = kind === "animal" ? "animals" : `icons/${kind}`;

  return (
    <Image
      src={`/brand/${dir}/${name}.png`}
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
  size = 28,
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
  size = 180,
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
