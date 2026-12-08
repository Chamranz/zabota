import type { MemberRosterEntry, MemberTeamRosterView, MemberTeamView } from "@/core/team/types";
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

/**
 * Состав команды для сотрудника: название, размер и участники под псевдонимами
 * (роль + статус). Осознанное расширение видимости: сотрудник видит псевдонимы
 * коллег, но **не** диагностику (цветов, баллов, светофора, ответов).
 *
 * Приватность: без join к `User` — только `Alias`. Доступно лишь тому, кто сам
 * состоит в команде: чтение начинается с его собственного `Membership`.
 */
export async function findMemberTeamRoster(
  userId: string,
): Promise<MemberTeamRosterView | null> {
  const membership = await prisma.membership.findFirst({
    where: { userId, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    select: {
      teamId: true,
      team: { select: { name: true } },
    },
  });

  if (!membership) return null;

  // Сотрудник видит только текущий состав: покинувшие команду (REVOKED) и
  // непринятые приглашения (INVITED) в него не попадают.
  const memberships = await prisma.membership.findMany({
    where: { teamId: membership.teamId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: {
      role: true,
      status: true,
      aliasAssignment: {
        select: { alias: { select: { label: true, emoji: true } } },
      },
    },
  });

  const members: MemberRosterEntry[] = memberships.map((entry) => ({
    aliasLabel: entry.aliasAssignment?.alias.label ?? null,
    emoji: entry.aliasAssignment?.alias.emoji ?? null,
    role: entry.role,
    status: entry.status,
  }));

  const size = members.length;

  return {
    teamId: membership.teamId,
    teamName: membership.team.name,
    size,
    members,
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
