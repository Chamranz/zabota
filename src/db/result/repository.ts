import type { PrismaClient } from "@prisma/client";
import type {
  InterpretationRecord,
  PracticeRecord,
  SubmittedScore,
} from "@/core/result/types";
import type { Direction } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";

/**
 * Чтение только своих данных результата.
 *
 * Здесь нет псевдонимов и связки с человеком: сервис передаёт membershipId,
 * который уже принадлежит текущему пользователю. Значения ответов не выбираются,
 * нужны только направления, чтобы взвесить личный цвет по числу ответов.
 */
export type ResultDb = Pick<PrismaClient, "submission" | "interpretation" | "practice">;

export const INTERPRETATION_VERSION = "v1";

export interface SubmittedResultRecord {
  id: string;
  isLeaderSelf: boolean;
  submittedAt: Date;
  cycleStartsAt: Date;
  scores: SubmittedScore[];
}

type StoredScore = Omit<SubmittedScore, "answersCount">;
type StoredAnswer = { question: { direction: Direction } };

/** Последняя отправленная анкета участника вместе с сохранёнными баллами. */
export async function findLatestSubmittedResult(
  membershipId: string,
  db: ResultDb = prisma,
): Promise<SubmittedResultRecord | null> {
  const submission = await db.submission.findFirst({
    where: { membershipId, status: "SUBMITTED" },
    orderBy: { submittedAt: "desc" },
    select: {
      id: true,
      isLeaderSelf: true,
      submittedAt: true,
      cycle: { select: { startsAt: true } },
      scores: {
        select: {
          direction: true,
          rawScore: true,
          normalized: true,
          color: true,
        },
      },
      answers: { select: { question: { select: { direction: true } } } },
    },
  });

  if (!submission || !submission.submittedAt) return null;

  const answersCount = new Map<Direction, number>();

  for (const answer of submission.answers as StoredAnswer[]) {
    const direction = answer.question.direction;
    answersCount.set(direction, (answersCount.get(direction) ?? 0) + 1);
  }

  return {
    id: submission.id,
    isLeaderSelf: submission.isLeaderSelf,
    submittedAt: submission.submittedAt,
    cycleStartsAt: submission.cycle.startsAt,
    scores: (submission.scores as StoredScore[]).map((score) => ({
      direction: score.direction,
      rawScore: score.rawScore,
      normalized: score.normalized,
      color: score.color,
      // Для сохранённого Score ответы всегда есть; 1 — безопасный фолбэк.
      answersCount: answersCount.get(score.direction) ?? 1,
    })),
  };
}

/** Интерпретации нужной версии по видимым направлениям. */
export async function findInterpretations(
  directions: readonly Direction[],
  version: string = INTERPRETATION_VERSION,
  db: ResultDb = prisma,
): Promise<InterpretationRecord[]> {
  return db.interpretation.findMany({
    where: { direction: { in: [...directions] }, version },
    select: {
      id: true,
      direction: true,
      version: true,
      minScore: true,
      maxScore: true,
      text: true,
    },
    orderBy: [{ direction: "asc" }, { minScore: "asc" }],
  });
}

/** Только активные практики по видимым направлениям. */
export async function findActivePractices(
  directions: readonly Direction[],
  db: ResultDb = prisma,
): Promise<PracticeRecord[]> {
  return db.practice.findMany({
    where: { direction: { in: [...directions] }, isActive: true },
    select: {
      id: true,
      key: true,
      direction: true,
      title: true,
      summary: true,
      isActive: true,
    },
    orderBy: { key: "asc" },
  });
}
