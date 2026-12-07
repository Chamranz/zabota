import type { HelpSignalStatus, MembershipStatus, PrismaClient } from "@prisma/client";
import { prisma } from "@/db/prisma";

/**
 * Чтение и запись сигналов «нужна помощь».
 *
 * ВАЖНО: в контексте руководителя здесь нет и не должно быть join к таблице
 * учётных записей. Сигналы отдаются только с псевдонимом (`HelpSignal → Alias`);
 * имя читается из `displayName` и только при `withName`. Тест приватности
 * проверяет отсутствие персональных полей.
 */
export type HelpSignalDb = Pick<PrismaClient, "helpSignal" | "membership">;

const signalSelect = {
  id: true,
  membershipId: true,
  teamId: true,
  aliasId: true,
  withName: true,
  displayName: true,
  reason: true,
  status: true,
  createdAt: true,
  acknowledgedAt: true,
} as const;

export interface HelpSignalRecord {
  id: string;
  membershipId: string;
  teamId: string;
  aliasId: string;
  withName: boolean;
  displayName: string | null;
  reason: string | null;
  status: HelpSignalStatus;
  createdAt: Date;
  acknowledgedAt: Date | null;
}

/** Псевдоним и команда своей membership — для отправки сигнала сотрудником. */
export interface MembershipAliasRecord {
  teamId: string;
  status: MembershipStatus;
  aliasId: string | null;
  aliasLabel: string | null;
  emoji: string | null;
}

/** Свой псевдоним по membership. Только Alias, без персональных данных. */
export async function findMembershipAlias(
  membershipId: string,
  db: HelpSignalDb = prisma,
): Promise<MembershipAliasRecord | null> {
  const membership = await db.membership.findUnique({
    where: { id: membershipId },
    select: {
      teamId: true,
      status: true,
      aliasAssignment: {
        select: { alias: { select: { id: true, label: true, emoji: true } } },
      },
    },
  });

  if (!membership) return null;

  return {
    teamId: membership.teamId,
    status: membership.status,
    aliasId: membership.aliasAssignment?.alias.id ?? null,
    aliasLabel: membership.aliasAssignment?.alias.label ?? null,
    emoji: membership.aliasAssignment?.alias.emoji ?? null,
  };
}

/** Активный (NEW) сигнал участника — для идемпотентного повторного отправления. */
export async function findActiveHelpSignalForMembership(
  membershipId: string,
  db: HelpSignalDb = prisma,
): Promise<HelpSignalRecord | null> {
  return db.helpSignal.findFirst({
    where: { membershipId, status: "NEW" },
    orderBy: { createdAt: "desc" },
    select: signalSelect,
  });
}

/** Последний сигнал участника независимо от статуса — для своего состояния. */
export async function findLatestHelpSignalForMembership(
  membershipId: string,
  db: HelpSignalDb = prisma,
): Promise<HelpSignalRecord | null> {
  return db.helpSignal.findFirst({
    where: { membershipId },
    orderBy: { createdAt: "desc" },
    select: signalSelect,
  });
}

export interface HelpSignalWriteInput {
  teamId: string;
  membershipId: string;
  aliasId: string;
  withName: boolean;
  displayName: string | null;
  reason: string | null;
}

export async function createHelpSignal(
  input: HelpSignalWriteInput,
  db: HelpSignalDb = prisma,
): Promise<{ id: string }> {
  return db.helpSignal.create({
    data: {
      teamId: input.teamId,
      membershipId: input.membershipId,
      aliasId: input.aliasId,
      withName: input.withName,
      displayName: input.displayName,
      reason: input.reason,
    },
    select: { id: true },
  });
}

export interface HelpSignalUpdateInput {
  withName: boolean;
  displayName: string | null;
  reason: string | null;
}

/** Повторная отправка обновляет активный сигнал, а не создаёт дубль. */
export async function updateActiveHelpSignal(
  membershipId: string,
  data: HelpSignalUpdateInput,
  db: HelpSignalDb = prisma,
): Promise<number> {
  const result = await db.helpSignal.updateMany({
    where: { membershipId, status: "NEW" },
    data: {
      withName: data.withName,
      displayName: data.displayName,
      reason: data.reason,
    },
  });

  return result.count;
}

/** Whitelisted-запись сигнала для руководителя: псевдоним и повод, без ПДн. */
export interface LeaderHelpSignalRecord {
  id: string;
  aliasLabel: string;
  emoji: string | null;
  withName: boolean;
  displayName: string | null;
  reason: string | null;
  status: HelpSignalStatus;
  createdAt: Date;
  acknowledgedAt: Date | null;
}

/**
 * Сигналы команды по статусу. Читаем только Alias, без Membership → User,
 * без membershipId и адресов электронной почты.
 */
export async function findHelpSignalsForTeam(
  teamId: string,
  status: HelpSignalStatus = "NEW",
  db: HelpSignalDb = prisma,
): Promise<LeaderHelpSignalRecord[]> {
  const signals = await db.helpSignal.findMany({
    where: { teamId, status },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      withName: true,
      displayName: true,
      reason: true,
      status: true,
      createdAt: true,
      acknowledgedAt: true,
      alias: { select: { label: true, emoji: true } },
    },
  });

  return signals.map((signal) => ({
    id: signal.id,
    aliasLabel: signal.alias.label,
    emoji: signal.alias.emoji,
    withName: signal.withName,
    displayName: signal.displayName,
    reason: signal.reason,
    status: signal.status,
    createdAt: signal.createdAt,
    acknowledgedAt: signal.acknowledgedAt,
  }));
}

export interface HelpSignalTeamRecord {
  id: string;
  teamId: string;
  status: HelpSignalStatus;
  acknowledgedAt: Date | null;
}

/** Сигнал вместе с командой — для проверки, что он принадлежит своей команде. */
export async function findHelpSignalTeam(
  signalId: string,
  db: HelpSignalDb = prisma,
): Promise<HelpSignalTeamRecord | null> {
  return db.helpSignal.findUnique({
    where: { id: signalId },
    select: { id: true, teamId: true, status: true, acknowledgedAt: true },
  });
}

export async function acknowledgeHelpSignal(
  signalId: string,
  acknowledgedAt: Date,
  db: HelpSignalDb = prisma,
): Promise<void> {
  await db.helpSignal.update({
    where: { id: signalId },
    data: { status: "ACKNOWLEDGED", acknowledgedAt },
  });
}
