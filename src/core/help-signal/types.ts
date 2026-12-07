/** Стабильные коды поводов сигнала «нужна помощь». Свободный текст не храним. */
export const HELP_REASON_KEYS = [
  "workload",
  "priorities",
  "team",
  "feedback",
  "personal",
  "other",
] as const;

export type HelpReasonKey = (typeof HELP_REASON_KEYS)[number];

export function isHelpReasonKey(value: unknown): value is HelpReasonKey {
  return typeof value === "string" && (HELP_REASON_KEYS as readonly string[]).includes(value);
}

export type HelpSignalStatusValue = "NEW" | "ACKNOWLEDGED";

/**
 * Состояние сигнала для самого сотрудника. Свои данные: имя можно показывать.
 * `status: "NONE"` — сигнала нет.
 */
export interface MyHelpSignalView {
  status: "NONE" | HelpSignalStatusValue;
  withName: boolean;
  displayName: string | null;
  reason: HelpReasonKey | null;
  reasonLabel: string | null;
  createdAt: Date | null;
  acknowledgedAt: Date | null;
}

/**
 * Whitelisted DTO сигнала для руководителя.
 * Ни userId, ни email, ни membershipId, ни ответов здесь нет.
 * Имя — только при `withName`, иначе null.
 */
export interface LeaderHelpSignalView {
  id: string;
  aliasLabel: string;
  displayName: string | null;
  reasonLabel: string | null;
  status: HelpSignalStatusValue;
  createdAt: Date;
  acknowledgedAt: Date | null;
}
