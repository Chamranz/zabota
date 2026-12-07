import type { Metadata, Viewport } from "next";
import { golosText, manrope } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Забота.",
    template: "%s · Забота.",
  },
  description:
    "Сервис осмысленной поддержки сотрудников и команд. Замечать важное. Действовать вовремя.",
  applicationName: "Забота.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f8f7fc",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className={`${manrope.variable} ${golosText.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
