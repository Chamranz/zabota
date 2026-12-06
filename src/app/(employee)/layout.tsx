import type { ReactNode } from "react";
import { requireActiveConsent } from "@/server/consent/require-consent";

/**
 * Без активного согласия актуальной версии опрос, результат и помощь
 * недоступны — редирект на /consent выполняется на сервере.
 */
export default async function EmployeeLayout({ children }: { children: ReactNode }) {
  await requireActiveConsent();

  return <>{children}</>;
}
