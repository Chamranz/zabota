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
  | "instrumentInterpretation"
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

export interface SharedMemberAxisRecord {
  axis: string;
  normalized: number;
  band: string | null;
  bandText: string | null;
}

export interface SharedMemberInstrumentRecord {
  key: string;
  title: string;
  kind: InstrumentKind;
  axes: SharedMemberAxisRecord[];
}

export interface SharedMemberProfileRecord {
  aliasLabel: string;
  emoji: string | null;
  instruments: SharedMemberInstrumentRecord[];
}

/**
 * Открытые профили участников команды: сотрудники, которые сами открыли профиль
 * (share=true) и имеют завершённые попытки по `SELF_OR_SHARED`-методикам.
 *
 * Приватность: берём только `Membership.role = MEMBER` (руководитель исключён),
 * читаем скалярный `userId` для сопоставления с попытками и `Alias` для
 * псевдонима. Никакого join к `User` — ни имени, ни почты. Порог не применяется:
 * это добровольно открытый профиль, а не агрегат.
 */
export async function findSharedMemberProfiles(
  teamId: string,
  db: InstrumentLeaderDb = prisma,
): Promise<SharedMemberProfileRecord[]> {
  const memberships = await db.membership.findMany({
    where: { teamId, status: "ACTIVE", role: "MEMBER" },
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

  const shares = await db.instrumentShare.findMany({
    where: {
      userId: { in: userIds },
      sharedWithLeader: true,
      instrument: { isActive: true, visibility: "SELF_OR_SHARED" },
    },
    select: { userId: true, instrumentId: true },
  });

  if (shares.length === 0) return [];

  // Пары «участник — методика», которые реально открыты этим участником.
  const sharedPairs = new Set(shares.map((share) => `${share.userId}:${share.instrumentId}`));
  const instrumentIds = [...new Set(shares.map((share) => share.instrumentId))];

  const instruments = await db.instrument.findMany({
    where: { id: { in: instrumentIds } },
    select: { id: true, key: true, title: true, kind: true, version: true },
  });

  const instrumentById = new Map(instruments.map((instrument) => [instrument.id, instrument]));

  const attempts = await db.instrumentAttempt.findMany({
    where: { userId: { in: userIds }, instrumentId: { in: instrumentIds }, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: { id: true, userId: true, instrumentId: true },
  });

  // Последняя завершённая попытка на пару «участник — методика».
  const latestAttemptByPair = new Map<string, string>();

  for (const attempt of attempts) {
    const pair = `${attempt.userId}:${attempt.instrumentId}`;

    if (!latestAttemptByPair.has(pair)) {
      latestAttemptByPair.set(pair, attempt.id);
    }
  }

  const attemptIds = [...latestAttemptByPair.values()];

  if (attemptIds.length === 0) return [];

  const scores = await db.instrumentScore.findMany({
    where: { attemptId: { in: attemptIds } },
    select: { attemptId: true, axis: true, normalized: true, band: true },
  });

  const scoresByAttempt = new Map<
    string,
    { axis: string; normalized: number; band: string | null }[]
  >();

  for (const score of scores) {
    const list = scoresByAttempt.get(score.attemptId) ?? [];
    list.push({ axis: score.axis, normalized: score.normalized, band: score.band });
    scoresByAttempt.set(score.attemptId, list);
  }

  const interpretations = await db.instrumentInterpretation.findMany({
    where: { instrumentId: { in: instrumentIds } },
    select: {
      instrumentId: true,
      axis: true,
      version: true,
      minScore: true,
      maxScore: true,
      label: true,
      text: true,
    },
  });

  const instrumentsByUser = new Map<string, SharedMemberInstrumentRecord[]>();

  for (const [pair, attemptId] of latestAttemptByPair) {
    if (!sharedPairs.has(pair)) continue;

    const separator = pair.indexOf(":");
    const userId = pair.slice(0, separator);
    const instrumentId = pair.slice(separator + 1);

    const alias = aliasByUser.get(userId);
    const instrument = instrumentById.get(instrumentId);
    const axisScores = scoresByAttempt.get(attemptId);

    if (!alias || !instrument || !axisScores || axisScores.length === 0) continue;

    const axes: SharedMemberAxisRecord[] = axisScores.map((score) => {
      const interpretation = interpretations.find(
        (item) =>
          item.instrumentId === instrumentId &&
          item.axis === score.axis &&
          item.version === instrument.version &&
          score.normalized >= item.minScore &&
          score.normalized <= item.maxScore,
      );

      return {
        axis: score.axis,
        normalized: score.normalized,
        band: score.band ?? interpretation?.label ?? null,
        bandText: interpretation?.text ?? null,
      };
    });

    const list = instrumentsByUser.get(userId) ?? [];
    list.push({ key: instrument.key, title: instrument.title, kind: instrument.kind, axes });
    instrumentsByUser.set(userId, list);
  }

  const profiles: SharedMemberProfileRecord[] = [];

  for (const [userId, instrumentsForUser] of instrumentsByUser) {
    const alias = aliasByUser.get(userId);

    if (!alias) continue;

    profiles.push({ aliasLabel: alias.label, emoji: alias.emoji, instruments: instrumentsForUser });
  }

  return profiles;
}
