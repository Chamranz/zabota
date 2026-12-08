import { inviteStatus } from "@/core/team/invite";
import { teamReadiness } from "@/core/team/rules";
import type { InviteSummary, LeaderTeamMemberView, TeamOverview } from "@/core/team/types";
import { prisma } from "@/db/prisma";

/**
 * Чтение команды для руководителя.
 *
 * ВАЖНО: здесь нет и не должно быть join к таблице пользователей.
 * Возвращаются только псевдонимы, статусы и агрегаты.
 * Тест приватности проверяет отсутствие персональных полей в этом файле.
 */
export async function findLeaderTeamOverview(ownerUserId: string): Promise<TeamOverview | null> {
  const team = await prisma.team.findUnique({
    where: { ownerUserId },
    select: {
      id: true,
      name: true,
      frequency: true,
      aliasTheme: { select: { title: true } },
      memberships: {
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          status: true,
          aliasAssignment: {
            select: { alias: { select: { label: true, emoji: true } } },
          },
        },
      },
      invites: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          expiresAt: true,
          revokedAt: true,
          acceptedCount: true,
          lastAcceptedAt: true,
          createdAt: true,
        },
      },
    },
  });

  if (!team) return null;

  const members: LeaderTeamMemberView[] = team.memberships.map((membership) => ({
    aliasLabel: membership.aliasAssignment?.alias.label ?? null,
    emoji: membership.aliasAssignment?.alias.emoji ?? null,
    status: membership.status,
    role: membership.role,
  }));

  // Готовность считаем только по сотрудникам: руководитель не «принимает
  // приглашение» и не должен закрывать порог TEAM_READY_MIN_ACCEPTED.
  const acceptedMembers = members.filter(
    (member) => member.status === "ACTIVE" && member.role === "MEMBER",
  ).length;

  // Размер команды — все ACTIVE, включая руководителя.
  const activeMembers = await prisma.membership.count({
    where: { teamId: team.id, status: "ACTIVE" },
  });

  const invites: InviteSummary[] = team.invites.map((invite) => ({
    id: invite.id,
    status: inviteStatus(invite),
    createdAt: invite.createdAt,
    expiresAt: invite.expiresAt,
    revokedAt: invite.revokedAt,
    acceptedCount: invite.acceptedCount,
    lastAcceptedAt: invite.lastAcceptedAt,
  }));

  return {
    teamId: team.id,
    teamName: team.name,
    frequency: team.frequency,
    aliasThemeTitle: team.aliasTheme?.title ?? null,
    members,
    invites,
    activeMembers,
    acceptedMembers,
    readiness: teamReadiness(acceptedMembers),
  };
}
