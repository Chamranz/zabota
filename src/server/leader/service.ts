import { assertCan } from "@/core/access/policy";
import type { Actor } from "@/core/access/types";
import type { LeaderStepFeedback } from "@/core/access/leader-view";
import type { LeaderDashboardView } from "@/core/leader/types";
import { buildLeaderDashboardView, type BuildLeaderDashboardInput } from "@/core/leader/view";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";
import { findLeaderStepsForCycle } from "@/db/leader-step/repository";
import {
  findDashboardCycle,
  findLeaderMemberScores,
  findLeaderRating,
  findLeaderStepTeam,
  updateLeaderStepDone,
  updateLeaderStepFeedback,
} from "@/db/leader/repository";
import { prisma } from "@/db/prisma";
import { ensureLeaderStepsForCycle } from "@/server/llm/leader-steps";
import { getActorContext } from "../auth/actor";
import { closeExpiredCycles } from "../survey/service";
import { runNotificationTick } from "../notifications/tick";

export type LeaderErrorCode = "FORBIDDEN" | "STEP_NOT_FOUND" | "INTERNAL";

export interface LeaderError {
  ok: false;
  code: LeaderErrorCode;
  message: string;
}

export type LeaderResult<T> = { ok: true; data: T } | LeaderError;

type LeaderActor = Actor & { teamId: string };

function ok<T>(data: T): LeaderResult<T> {
  return { ok: true, data };
}

function fail(code: LeaderErrorCode, message: string): LeaderError {
  return { ok: false, code, message };
}

/** Руководитель своей команды или null; права проверяются через policy. */
async function requireLeaderActor(userId: string): Promise<LeaderActor | null> {
  const actor = await getActorContext(userId);

  if (!actor || actor.role !== "LEADER" || !actor.teamId) return null;

  assertCan(actor, "view:team_traffic", { teamId: actor.teamId });

  return { ...actor, teamId: actor.teamId };
}

/**
 * Оппортунистический тик уведомлений по команде: напоминания и смена цвета.
 * Сбой доставки не должен ломать кабинет руководителя.
 */
async function runNotificationTickQuietly(teamId: string, now: Date): Promise<void> {
  try {
    await runNotificationTick(now, { teamId });
  } catch {
    // Уведомления не должны ломать открытие кабинета.
  }
}

/**
 * Кабинет руководителя: светофор команды, средняя оценка и три шага.
 *
 * - только своя команда, права через view:team_traffic;
 * - активный цикл, иначе последний;
 * - шаги до-генерируются лениво при 4+ ответивших;
 * - без персональных данных: только псевдонимы и агрегаты.
 */
export async function getLeaderDashboard(
  userId: string,
  now: Date = new Date(),
): Promise<LeaderDashboardView | null> {
  const actor = await requireLeaderActor(userId);

  if (!actor) return null;

  await closeExpiredCycles(now);

  await runNotificationTickQuietly(actor.teamId, now);

  const cycle = await findDashboardCycle(actor.teamId);

  if (!cycle) return null;

  const members = await findLeaderMemberScores(cycle.id);
  const respondents = members.filter((member) => !member.isLeaderSelf).length;

  if (respondents >= DEFAULT_SCORING_CONFIG.minRespondents) {
    try {
      await ensureLeaderStepsForCycle(cycle.id);
    } catch {
      // Ленивая генерация шагов не должна ломать экран.
    }
  }

  const [leaderRating, steps] = await Promise.all([
    findLeaderRating(cycle.id, "LEADER"),
    findLeaderStepsForCycle(cycle.id),
  ]);

  const input: BuildLeaderDashboardInput = {
    cycleId: cycle.id,
    cycleStatus: cycle.status,
    windowEndsAt: cycle.windowEndsAt,
    members: members.map((member) => ({
      aliasLabel: member.aliasLabel,
      emoji: member.emoji,
      scores: member.scores,
      isLeaderSelf: member.isLeaderSelf,
    })),
    leaderRating,
    steps,
  };

  return buildLeaderDashboardView(input);
}

/** Отметка «сделал» на шаге своей команды; повторное нажатие снимает отметку. */
export async function toggleLeaderStepDone(
  userId: string,
  stepId: string,
): Promise<LeaderResult<{ done: boolean }>> {
  const actor = await requireLeaderActor(userId);

  if (!actor) return fail("FORBIDDEN", "Шаги доступны только руководителю команды");

  const step = await findLeaderStepTeam(stepId);

  if (!step || step.teamId !== actor.teamId) {
    return fail("STEP_NOT_FOUND", "Шаг не найден");
  }

  const doneAt = step.doneAt ? null : new Date();
  await updateLeaderStepDone(stepId, doneAt);

  await prisma.auditLog.create({
    data: {
      event: "leader.step_done",
      actorId: userId,
      entity: "LeaderStep",
      meta: { stepId, done: doneAt !== null },
    },
  });

  return ok({ done: doneAt !== null });
}

/** Оценка полезности шага: полезно / не очень, с возможностью снять оценку. */
export async function setLeaderStepFeedback(
  userId: string,
  stepId: string,
  feedback: LeaderStepFeedback,
): Promise<LeaderResult<{ feedback: LeaderStepFeedback }>> {
  const actor = await requireLeaderActor(userId);

  if (!actor) return fail("FORBIDDEN", "Шаги доступны только руководителю команды");

  const step = await findLeaderStepTeam(stepId);

  if (!step || step.teamId !== actor.teamId) {
    return fail("STEP_NOT_FOUND", "Шаг не найден");
  }

  await updateLeaderStepFeedback(stepId, feedback);

  await prisma.auditLog.create({
    data: {
      event: "leader.step_feedback",
      actorId: userId,
      entity: "LeaderStep",
      meta: { stepId, feedback },
    },
  });

  return ok({ feedback });
}
