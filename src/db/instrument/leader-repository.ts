import type { InstrumentKind, PrismaClient } from "@prisma/client";
import { prisma } from "@/db/prisma";

/**
 * Read-модель руководителя для карты ролей команды.
 *
 * ВАЖНО: здесь нет и не должно быть join к таблице учётных записей (`User`).
 * Профили отдаются только под псевдонимом (`Membership → AliasAssignment →
 * Alias`) и только для тех, кто сам открыл результат (`InstrumentShare`).
 * Читается скалярный `Membership.userId` для сопоставления с попытками, но не
 * почта и не имя. Тест приватности проверяет отсутствие персональных полей.
 */
export type InstrumentLeaderDb = Pick<
  PrismaClient,
  | "membership"
  | "instrument"
  | "instrumentShare"
  | "instrumentAttempt"
  | "instrumentScore"
>;

export interface SharedProfileRecord {
  aliasLabel: string;
  emoji: string | null;
  axes: { axis: string; normalized: number }[];
}

/**
 * Открытые профили команды по методике указанного вида (по умолчанию Big Five).
 * Возвращает только участников, которые открыли результат и завершили попытку.
 */
export async function findSharedProfiles(
  teamId: string,
  kind: InstrumentKind,
  db: InstrumentLeaderDb = prisma,
): Promise<SharedProfileRecord[]> {
  const memberships = await db.membership.findMany({
    where: { teamId, status: "ACTIVE" },
    select: {
      userId: true,
      aliasAssignment: { select: { alias: { select: { label: true, emoji: true } } } },
    },
  });

  const aliasByUser = new Map<string, { label: string; emoji: string | null }>();

  for (const membership of memberships) {
    const alias = membership.aliasAssignment?.alias;

    if (alias) {
      aliasByUser.set(membership.userId, { label: alias.label, emoji: alias.emoji });
    }
  }

  const userIds = [...aliasByUser.keys()];

  if (userIds.length === 0) return [];

  const instrument = await db.instrument.findFirst({
    where: { kind, isActive: true },
    select: { id: true },
  });

  if (!instrument) return [];

  const shares = await db.instrumentShare.findMany({
    where: { userId: { in: userIds }, instrumentId: instrument.id, sharedWithLeader: true },
    select: { userId: true },
  });

  const sharedUserIds = shares.map((share) => share.userId);

  if (sharedUserIds.length === 0) return [];

  const attempts = await db.instrumentAttempt.findMany({
    where: { userId: { in: sharedUserIds }, instrumentId: instrument.id, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: { id: true, userId: true },
  });

  // Последняя завершённая попытка на участника.
  const latestAttemptByUser = new Map<string, string>();

  for (const attempt of attempts) {
    if (!latestAttemptByUser.has(attempt.userId)) {
      latestAttemptByUser.set(attempt.userId, attempt.id);
    }
  }

  const attemptIds = [...latestAttemptByUser.values()];

  if (attemptIds.length === 0) return [];

  const scores = await db.instrumentScore.findMany({
    where: { attemptId: { in: attemptIds } },
    select: { attemptId: true, axis: true, normalized: true },
  });

  const scoresByAttempt = new Map<string, { axis: string; normalized: number }[]>();

  for (const score of scores) {
    const list = scoresByAttempt.get(score.attemptId) ?? [];
    list.push({ axis: score.axis, normalized: score.normalized });
    scoresByAttempt.set(score.attemptId, list);
  }

  const profiles: SharedProfileRecord[] = [];

  for (const [userId, attemptId] of latestAttemptByUser) {
    const alias = aliasByUser.get(userId);
    const axisScores = scoresByAttempt.get(attemptId);

    if (!alias || !axisScores || axisScores.length === 0) continue;

    profiles.push({ aliasLabel: alias.label, emoji: alias.emoji, axes: axisScores });
  }

  return profiles;
}
