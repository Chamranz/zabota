import type { Metadata } from "next";
import { EmployeePlaceholder } from "@/components/employee-placeholder";

export const metadata: Metadata = {
  title: "Нужна помощь",
};

export default function HelpPage() {
  return (
    <EmployeePlaceholder
      eyebrow="Экран 5 · Нужна помощь"
      title="Нужна помощь"
      description="Здесь можно будет отправить сигнал руководителю под псевдонимом или с именем и выбрать короткий повод."
    />
  );
}
