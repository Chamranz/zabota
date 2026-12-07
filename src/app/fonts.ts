import { Golos_Text, Manrope } from "next/font/google";

/**
 * Фирменные шрифты «Забота.» из брендбука: Manrope для заголовков,
 * Golos Text для текста.
 *
 * `next/font/google` скачивает шрифты на этапе сборки и раздаёт их с нашего
 * домена (без runtime-запросов к Google). Открытые лицензии OFL.
 */
export const manrope = Manrope({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

export const golosText = Golos_Text({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-golos",
  display: "swap",
});
