import { ForbiddenError, type Action, type Actor, type Resource } from "./types";

const LEADER_ONLY_ACTIONS: readonly Action[] = [
  "view:team_traffic",
  "view:member_colors",
  "view:leader_rating",
  "view:help_signals",
  "view:team_roles",
  "manage:team",
  "create:cycle",
  "export:report",
];

function sameTeam(actor: Actor, resource: Resource): boolean {
  return Boolean(actor.teamId) && actor.teamId === resource.teamId;
}

/**
 * Матрица доступа MVP.
 * Руководитель действует только в своей команде; сотрудник — только со своими данными.
 */
export function can(actor: Actor, action: Action, resource: Resource = {}): boolean {
  if (action === "view:own_result") {
    return Boolean(actor.membershipId) && sameTeam(actor, resource);
  }

  if (action === "send:help_signal") {
    return Boolean(actor.membershipId) && sameTeam(actor, resource);
  }

  if (LEADER_ONLY_ACTIONS.includes(action)) {
    return actor.role === "LEADER" && sameTeam(actor, resource);
  }

  return false;
}

export function assertCan(actor: Actor, action: Action, resource: Resource = {}): void {
  if (!can(actor, action, resource)) {
    throw new ForbiddenError(action);
  }
}
