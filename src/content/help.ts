import type { HelpContact } from "@/core/result/types";

/**
 * Контакты помощи для красной зоны.
 *
 * Правила:
 * - только официальные федеральные службы;
 * - номер не выдумывать: источник и дата проверки обязательны;
 * - до пилота нужна юридическая и клиническая проверка,
 *   поэтому у неподтверждённых номеров стоит needsVerification.
 */
export const HELP_REQUIRES_VERIFICATION = true;

export const HELP_CONTACTS: readonly HelpContact[] = [
  {
    name: "Единый номер экстренных служб",
    phone: "112",
    description:
      "Круглосуточно и бесплатно. Если есть непосредственная угроза жизни или здоровью.",
    sourceUrl: "https://www.mchs.gov.ru/",
    checkedAt: "2026-12-01",
    needsVerification: false,
  },
  {
    name: "Экстренная психологическая помощь МЧС России",
    phone: "8-800-775-17-17",
    description:
      "Круглосуточная бесплатная психологическая помощь. Номер нужно подтвердить по официальному источнику перед пилотом.",
    sourceUrl: "https://www.mchs.gov.ru/",
    checkedAt: "2026-12-01",
    needsVerification: true,
  },
];
