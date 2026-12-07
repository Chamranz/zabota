import { Prisma } from "@prisma/client";
import { assertCan, can } from "@/core/access/policy";
import type { Actor } from "@/core/access/types";
import {
  isHelpReasonKey,
  type HelpReasonKey,
  type LeaderHelpSignalView,
  type MyHelpSignalView,
} from "@/core/help-signal/types";
import {
  buildLeaderHelpSignalsView,
  buildMyHelpSignalView,
  type LeaderHelpSignalInput,
  type MyHelpSignalInput,
} from "@/core/help-signal/view";
import {
  acknowledgeHelpSignal as acknowledgeHelpSignalDb,
  createHelpSignal,
  findActiveHelpSignalForMembership,
  findHelpSignalsForTeam,
  findHelpSignalTeam,
  findLatestHelpSignalForMembership,
  findMembershipAlias,
  updateActiveHelpSignal,
  type HelpSignalRecord,
  type LeaderHelpSignalRecord,
} from "@/db/help-signal/repository";
import { prisma } from "@/db/prisma";
import { getActorContext } from "../auth/actor";
import { getConsentState } from "../consent/service";
import { notifyHelpSignal } from "../notifications/service";

export type HelpSignalErrorCode =
  | "FORBIDDEN"
  | "NOT_MEMBER"
  | "NO_CONSENT"
  | "NO_ALIAS"
  | "INVALID_REASON"
  | "NAME_REQUIRED"
  | "SIGNAL_NOT_FOUND"
  | "INTERNAL";

export interface HelpSignalError {
  ok: false;
  code: HelpSignalErrorCode;
  message: string;
}

export type HelpSignalResult<T> = { ok: true; data: T } | HelpSignalError;

type MemberActor = Actor & { membershipId: string; teamId: string };
type LeaderActor = Actor & { teamId: string };

function ok<T>(data: T): HelpSignalResult<T> {
  return { ok: true, data };
}

function fail(code: HelpSignalErrorCode, message: string): HelpSignalError {
  return { ok: false, code, message };
}

/** Активный участник с псевдонимом; сигнал отправляет только сотрудник. */
async function requireMemberActor(userId: string): Promise<MemberActor | null> {
  const actor = await getActorContext(userId);

  if (!actor || actor.role !== "MEMBER" || !actor.membershipId || !actor.teamId) return null;

  return { ...actor, membershipId: actor.membershipId, teamId: actor.teamId };
}

async function requireLeaderActor(userId: string): Promise<LeaderActor | null> {
  const actor = await getActorContext(userId);

  if (!actor || actor.role !== "LEADER" || !actor.teamId) return null;

  return { ...actor, teamId: actor.teamId };
}

/** Имя обрезаем и схлопываем пробелы: в БД попадает только короткая строка. */
function normalizeName(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;

  const trimmed = value.trim().replace(/\s+/g, " ");

  return trimmed ? trimmed.slice(0, 80) : null;
}

function toMyInput(record: HelpSignalRecord): MyHelpSignalInput {
  return {
    status: record.status,
    withName: record.withName,
    displayName: record.displayName,
    reason: record.reason,
    createdAt: record.createdAt,
    acknowledgedAt: record.acknowledgedAt,
  };
}

function toLeaderInput(record: LeaderHelpSignalRecord): LeaderHelpSignalInput {
  return {
    id: record.id,
    aliasLabel: record.aliasLabel,
    withName: record.withName,
    displayName: record.displayName,
    reason: record.reason,
    status: record.status,
    createdAt: record.createdAt,
    acknowledgedAt: record.acknowledgedAt,
  };
}

/**
 * Уведомление руководителю о сигнале. Сбой доставки не должен ломать отправку
 * сигнала: дедуп по `signalId` защищает от повторов.
 */
async function notifyHelpSignalQuietly(signalId: string, teamId: string): Promise<void> {
  try {
    await notifyHelpSignal({ signalId, teamId });
  } catch {
    // Уведомление не должно ломать отправку сигнала.
  }
}

export interface SendHelpSignalInput {
  withName: boolean;
  reason: HelpReasonKey;
  displayName?: string | null;
}

/**
 * Отправка сигнала «нужна помощь».
 *
 * - только активный участник команды с активным согласием и псевдонимом;
 * - повод — из фиксированного списка, свободный текст не храним;
 * - имя сохраняется только при `withName`;
 * - идемпотентно: повтор обновляет активный сигнал, а не создаёт дубль;
 * - персональные данные и имя в логи не пишутся.
 */
export async function sendHelpSignal(
  userId: string,
  input: SendHelpSignalInput,
): Promise<HelpSignalResult<MyHelpSignalView>> {
  const actor = await requireMemberActor(userId);

  if (!actor) return fail("NOT_MEMBER", "Отправить сигнал может участник команды");

  assertCan(actor, "send:help_signal", { teamId: actor.teamId });

  if (!isHelpReasonKey(input.reason)) {
    return fail("INVALID_REASON", "Выбери повод из списка");
  }

  const consent = await getConsentState(userId);

  if (!consent.access.allowed) {
    return fail("NO_CONSENT", "Без активного согласия сигнал отправить нельзя");
  }

  const alias = await findMembershipAlias(actor.membershipId);

  if (!alias || alias.status !== "ACTIVE" || !alias.aliasId) {
    return fail("NO_ALIAS", "Псевдоним не найден. Обратись к руководителю.");
  }

  const displayName = input.withName ? normalizeName(input.displayName) : null;

  if (input.withName && !displayName) {
    return fail("NAME_REQUIRED", "Укажи имя или выбери псевдоним");
  }

  const write = {
    withName: input.withName,
    displayName,
    reason: input.reason,
  };

  try {
    const active = await findActiveHelpSignalForMembership(actor.membershipId);

    if (active) {
      await updateActiveHelpSignal(actor.membershipId, write);
    } else {
      await createHelpSignal({
        teamId: actor.teamId,
        membershipId: actor.membershipId,
        aliasId: alias.aliasId,
        ...write,
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // Конкурентная отправка: активный сигнал уже создан — обновляем его.
      await updateActiveHelpSignal(actor.membershipId, write);
    } else {
      return fail("INTERNAL", "Не удалось отправить сигнал. Попробуй ещё раз.");
    }
  }

  await prisma.auditLog.create({
    data: {
      event: "help_signal.sent",
      actorId: userId,
      entity: "HelpSignal",
      meta: { withName: input.withName },
    },
  });

  const latest = await findLatestHelpSignalForMembership(actor.membershipId);

  if (latest) {
    await notifyHelpSignalQuietly(latest.id, actor.teamId);
  }

  return ok(buildMyHelpSignalView(latest ? toMyInput(latest) : null));
}

/** Своё состояние сигнала. Пустое состояние, если сигнала нет или роль не сотрудник. */
export async function getMyHelpSignal(userId: string): Promise<MyHelpSignalView> {
  const actor = await requireMemberActor(userId);

  if (!actor) return buildMyHelpSignalView(null);

  const latest = await findLatestHelpSignalForMembership(actor.membershipId);

  return buildMyHelpSignalView(latest ? toMyInput(latest) : null);
}

/**
 * Активные сигналы своей команды для руководителя.
 * Возвращаются только псевдоним, повод и время: имя — лишь при `withName`.
 */
export async function getLeaderHelpSignals(userId: string): Promise<LeaderHelpSignalView[]> {
  const actor = await requireLeaderActor(userId);

  if (!actor) return [];

  if (!can(actor, "view:help_signals", { teamId: actor.teamId })) return [];

  const records = await findHelpSignalsForTeam(actor.teamId, "NEW");

  return buildLeaderHelpSignalsView(records.map(toLeaderInput));
}

/** Отметка «принял к работе»; чужой сигнал недоступен. */
export async function acknowledgeHelpSignal(
  userId: string,
  signalId: string,
): Promise<HelpSignalResult<{ status: "ACKNOWLEDGED" }>> {
  const actor = await requireLeaderActor(userId);

  if (!actor) return fail("FORBIDDEN", "Сигналы доступны только руководителю команды");

  assertCan(actor, "view:help_signals", { teamId: actor.teamId });

  const signal = await findHelpSignalTeam(signalId);

  if (!signal || signal.teamId !== actor.teamId) {
    return fail("SIGNAL_NOT_FOUND", "Сигнал не найден");
  }

  if (signal.status === "ACKNOWLEDGED") {
    return ok({ status: "ACKNOWLEDGED" });
  }

  await acknowledgeHelpSignalDb(signalId, new Date());

  await prisma.auditLog.create({
    data: {
      event: "help_signal.acknowledged",
      actorId: userId,
      entity: "HelpSignal",
      meta: { signalId },
    },
  });

  return ok({ status: "ACKNOWLEDGED" });
}
