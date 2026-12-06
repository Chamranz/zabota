import type { Actor } from "@/core/access/types";
import { prisma } from "@/db/prisma";

/**
 * Контекст пользователя для проверки прав.
 * Роль берём из Membership, а не из глобального User.role:
 * в MVP роль определяется участием в команде.
 */
export async function getActorContext(userId: string): Promise<Actor | null> {
  const membership = await prisma.membership.findFirst({
    where: { userId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, teamId: true, role: true },
  });

  if (!membership) return null;

  return {
    userId,
    role: membership.role,
    teamId: membership.teamId,
    membershipId: membership.id,
  };
}
