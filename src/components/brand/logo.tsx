import { BrandMark } from "./brand-mark";

/**
 * Основной логотип: название слева и круговой знак справа.
 * Точка — часть логотипа.
 */
export function Logo({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <span className="text-xl font-semibold tracking-tight text-brand-indigo">Забота.</span>
      <BrandMark size={size} />
    </span>
  );
}
