export type TeamRole = "LEADER" | "MEMBER";

export type MembershipState = "INVITED" | "ACTIVE" | "REVOKED";

/**
 * Whitelisted DTO для руководителя: псевдоним, роль и статус.
 * Ни userId, ни email, ни membershipId сюда не попадают.
 * Роль нужна, чтобы отличить руководителя от сотрудников в списке команды.
 */
export interface LeaderTeamMemberView {
  aliasLabel: string | null;
  emoji: string | null;
  status: MembershipState;
  role: TeamRole;
}

export interface InviteSummary {
  id: string;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  acceptedCount: number;
  lastAcceptedAt: Date | null;
}

export interface TeamOverview {
  teamId: string;
  teamName: string;
  frequency: "WEEK" | "BIWEEK" | "MONTH";
  aliasThemeTitle: string | null;
  members: LeaderTeamMemberView[];
  invites: InviteSummary[];
  activeMembers: number;
  acceptedMembers: number;
  readiness: {
    accepted: number;
    required: number;
    remaining: number;
    ready: boolean;
  };
}

/** Данные для самого сотрудника: своя команда и свой псевдоним. */
export interface MemberTeamView {
  teamId: string;
  teamName: string;
  role: TeamRole;
  status: MembershipState;
  aliasLabel: string | null;
  emoji: string | null;
}

/**
 * Участник команды в read-модели сотрудника: только псевдоним, роль и статус.
 * Никакой диагностики (цветов, баллов, светофора, ответов) — только состав.
 */
export interface MemberRosterEntry {
  aliasLabel: string | null;
  emoji: string | null;
  role: TeamRole;
  status: MembershipState;
}

/**
 * Состав команды для сотрудника: название, размер и участники под
 * псевдонимами. Осознанное расширение видимости: сотрудник видит псевдонимы
 * коллег, но не диагностику. Без `userId`/`email`/`membershipId`.
 */
export interface MemberTeamRosterView {
  teamId: string;
  teamName: string;
  size: number;
  members: MemberRosterEntry[];
}
