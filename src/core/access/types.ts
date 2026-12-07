export type TeamRole = "LEADER" | "MEMBER";

export type Action =
  | "view:own_result"
  | "view:team_traffic"
  | "view:member_colors"
  | "view:leader_rating"
  | "view:help_signals"
  | "view:team_roles"
  | "send:help_signal"
  | "manage:team"
  | "create:cycle"
  | "export:report";

/** Контекст пользователя в конкретной команде. */
export interface Actor {
  userId: string;
  role: TeamRole;
  teamId: string | null;
  membershipId: string | null;
}

export interface Resource {
  teamId?: string;
  targetMembershipId?: string;
}

export class ForbiddenError extends Error {
  readonly code = "FORBIDDEN";

  constructor(action: Action) {
    super(`Действие недоступно: ${action}`);
    this.name = "ForbiddenError";
  }
}
