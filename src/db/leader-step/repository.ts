import type { Feedback, Prisma, PrismaClient } from "@prisma/client";
import type { Direction } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";

/**
 * Доступ к шагам руководителя на неделю (ФТ-14).
 *
 * Шаги привязаны к циклу и направлению, без привязки к конкретному человеку.
 * Здесь нет и не должно быть join к пользователям, псевдонимов и почты.
 */
export type LeaderStepDb = Pick<PrismaClient, "leaderStep">;

export interface LeaderStepRecord {
  id: string;
  direction: Direction;
  sortOrder: number;
  text: string;
  doneAt: Date | null;
  feedback: Feedback | null;
}

/** Один новый шаг руководителю. sortOrder начинается с 1. */
export interface NewLeaderStep {
  direction: Direction;
  sortOrder: number;
  text: string;
}

const leaderStepSelect = {
  id: true,
  direction: true,
  sortOrder: true,
  text: true,
  doneAt: true,
  feedback: true,
} satisfies Prisma.LeaderStepSelect;

/** Сколько шагов уже сохранено для цикла: нужно для идемпотентности. */
export async function countLeaderStepsForCycle(
  cycleId: string,
  db: LeaderStepDb = prisma,
): Promise<number> {
  return db.leaderStep.count({ where: { cycleId } });
}

/** Шаги цикла в порядке отображения. */
export async function findLeaderStepsForCycle(
  cycleId: string,
  db: LeaderStepDb = prisma,
): Promise<LeaderStepRecord[]> {
  return db.leaderStep.findMany({
    where: { cycleId },
    orderBy: { sortOrder: "asc" },
    select: leaderStepSelect,
  });
}

/** Запись шагов руководителю одной пачкой. */
export async function createLeaderSteps(
  cycleId: string,
  items: readonly NewLeaderStep[],
  db: LeaderStepDb = prisma,
): Promise<number> {
  if (items.length === 0) return 0;

  const result = await db.leaderStep.createMany({
    data: items.map((item) => ({
      cycleId,
      direction: item.direction,
      sortOrder: item.sortOrder,
      text: item.text,
    })),
  });

  return result.count;
}
