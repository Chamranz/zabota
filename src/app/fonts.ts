import localFont from "next/font/local";

/**
 * Фирменные шрифты «Забота.» из брендбука: Manrope для заголовков,
 * Golos Text для текста.
 *
 * Шрифты self-hosted (`next/font/local`): файлы лежат в `src/assets/fonts`,
 * поэтому сборка не обращается к Google Fonts — образ собирается офлайн
 * (на ВМ без доступа к Google). Обе гарнитуры — вариативные (ось wght),
 * покрывают кириллицу и латиницу. Открытые лицензии OFL.
 */
export const manrope = localFont({
  src: "../assets/fonts/Manrope.ttf",
  variable: "--font-manrope",
  display: "swap",
  weight: "200 800",
});

export const golosText = localFont({
  src: "../assets/fonts/GolosText.ttf",
  variable: "--font-golos",
  display: "swap",
  weight: "400 900",
});
