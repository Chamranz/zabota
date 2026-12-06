export type TeamRole = "LEADER" | "MEMBER";

export type MembershipState = "INVITED" | "ACTIVE" | "REVOKED";

/**
 * Whitelisted DTO для руководителя: только псевдоним и статус.
 * Ни userId, ни email, ни membershipId сюда не попадают.
 */
export interface LeaderTeamMemberView {
  aliasLabel: string | null;
  emoji: string | null;
  status: MembershipState;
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
