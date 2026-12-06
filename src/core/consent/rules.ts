/**
 * Чистое правило доступа к опросам.
 *
 * Согласие действует, только если:
 * - оно есть и уже вступило в силу;
 * - не отозвано на текущий момент;
 * - выдано на актуальную версию документа.
 */
export type ConsentDenialReason = "MISSING" | "REVOKED" | "OUTDATED";

export interface ConsentSnapshot {
  readonly docVersion: string;
  readonly grantedAt: Date;
  readonly revokedAt: Date | null;
}

export type SurveyAccess =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: ConsentDenialReason };

export function canTakeSurvey(
  consent: ConsentSnapshot | null,
  currentVersion: string,
  now: Date = new Date(),
): SurveyAccess {
  if (!consent) return { allowed: false, reason: "MISSING" };

  if (consent.grantedAt.getTime() > now.getTime()) {
    return { allowed: false, reason: "MISSING" };
  }

  if (consent.revokedAt && consent.revokedAt.getTime() <= now.getTime()) {
    return { allowed: false, reason: "REVOKED" };
  }

  if (consent.docVersion !== currentVersion) {
    return { allowed: false, reason: "OUTDATED" };
  }

  return { allowed: true };
}
