import type { MemberTeamView } from "@/core/team/types";
import { prisma } from "@/db/prisma";

/**
 * Данные команды для самого сотрудника: название, своя роль и свой псевдоним.
 * Чужие участники и их данные сюда не попадают.
 */
export async function findMemberTeam(userId: string): Promise<MemberTeamView | null> {
  const membership = await prisma.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      teamId: true,
      role: true,
      status: true,
      team: { select: { name: true } },
      aliasAssignment: {
        select: { alias: { select: { label: true, emoji: true } } },
      },
    },
  });

  if (!membership) return null;

  return {
    teamId: membership.teamId,
    teamName: membership.team.name,
    role: membership.role,
    status: membership.status,
    aliasLabel: membership.aliasAssignment?.alias.label ?? null,
    emoji: membership.aliasAssignment?.alias.emoji ?? null,
  };
}

export async function findActiveMemberTeam(userId: string): Promise<MemberTeamView | null> {
  const membership = await prisma.membership.findFirst({
    where: { userId, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    select: {
      teamId: true,
      role: true,
      status: true,
      team: { select: { name: true } },
      aliasAssignment: {
        select: { alias: { select: { label: true, emoji: true } } },
      },
    },
  });

  if (!membership) return null;

  return {
    teamId: membership.teamId,
    teamName: membership.team.name,
    role: membership.role,
    status: membership.status,
    aliasLabel: membership.aliasAssignment?.alias.label ?? null,
    emoji: membership.aliasAssignment?.alias.emoji ?? null,
  };
}
