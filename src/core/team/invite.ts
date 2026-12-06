import { createHash, randomBytes } from "node:crypto";
import { INVITE_TTL_DAYS } from "./rules";

export const INVITE_TOKEN_BYTES = 32;

export interface InviteState {
  expiresAt: Date;
  revokedAt: Date | null;
}

export type InviteStatus = "ACTIVE" | "EXPIRED" | "REVOKED";

/** 32 случайных байта в base64url: перебор нецелесообразен. */
export function generateInviteToken(): string {
  return randomBytes(INVITE_TOKEN_BYTES).toString("base64url");
}

/** В БД храним только SHA-256: утечка таблицы не даёт рабочих ссылок. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex");
}

export function inviteExpiresAt(
  now: Date = new Date(),
  days: number = INVITE_TTL_DAYS,
): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1_000);
}

export function inviteStatus(invite: InviteState, now: Date = new Date()): InviteStatus {
  if (invite.revokedAt) return "REVOKED";
  if (invite.expiresAt.getTime() <= now.getTime()) return "EXPIRED";
  return "ACTIVE";
}

export function isInviteActive(invite: InviteState, now: Date = new Date()): boolean {
  return inviteStatus(invite, now) === "ACTIVE";
}

export function buildInviteUrl(appUrl: string, token: string): string {
  return `${appUrl.replace(/\/+$/, "")}/invite/${encodeURIComponent(token)}`;
}
