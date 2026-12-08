import type { Feedback, Prisma, PrismaClient } from "@prisma/client";
import type { CycleStatusValue } from "@/core/survey/types";
import type { Direction, DirectionScore } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";

/**
 * Чтение кабинета руководителя.
 *
 * ВАЖНО: здесь нет и не должно быть join к таблице пользователей.
 * Участники отдаются только под псевдонимами (`Submission → Alias`),
 * значения ответов не выбираются — для взвешивания личного цвета нужны
 * только направления. Тест приватности проверяет отсутствие персональных полей.
 */
export type LeaderDb = Pick<
  PrismaClient,
  "surveyCycle" | "submission" | "leaderRating" | "leaderStep"
>;

export interface DashboardCycleRecord {
  id: string;
  teamId: string;
  startsAt: Date;
  windowEndsAt: Date;
  status: CycleStatusValue;
}

const cycleSelect = {
  id: true,
  teamId: true,
  startsAt: true,
  windowEndsAt: true,
  status: true,
} satisfies Prisma.SurveyCycleSelect;

/** Активный цикл команды, иначе последний по времени. */
export async function findDashboardCycle(
  teamId: string,
  db: LeaderDb = prisma,
): Promise<DashboardCycleRecord | null> {
  const active = await db.surveyCycle.findFirst({
    where: { teamId, status: "ACTIVE" },
    orderBy: { startsAt: "desc" },
    select: cycleSelect,
  });

  if (active) return active;

  return db.surveyCycle.findFirst({
    where: { teamId },
    orderBy: { startsAt: "desc" },
    select: cycleSelect,
  });
}

type StoredScore = {
  direction: Direction;
  rawScore: number;
  normalized: number;
  color: DirectionScore["color"];
};

/** Баллы участника по циклу под псевдонимом, без персональных данных. */
export interface LeaderMemberScoreRecord {
  aliasLabel: string;
  emoji: string | null;
  isLeaderSelf: boolean;
  scores: DirectionScore[];
}

/**
 * Отправленные анкеты цикла с баллами и псевдонимами.
 * Значения ответов не читаем: считаем только направления, чтобы взвесить
 * личный цвет по числу ответов.
 */
export async function findLeaderMemberScores(
  cycleId: string,
  db: LeaderDb = prisma,
): Promise<LeaderMemberScoreRecord[]> {
  const submissions = await db.submission.findMany({
    // Только ACTIVE-участники: покинувший команду не влияет на светофор.
    where: { cycleId, status: "SUBMITTED", membership: { status: "ACTIVE" } },
    orderBy: { startedAt: "asc" },
    select: {
      isLeaderSelf: true,
      alias: { select: { label: true, emoji: true } },
      scores: {
        select: { direction: true, rawScore: true, normalized: true, color: true },
      },
      answers: { select: { question: { select: { direction: true } } } },
    },
  });

  return submissions.map((submission) => {
    const answersCount = new Map<Direction, number>();

    for (const answer of submission.answers) {
      const direction = answer.question.direction;
      answersCount.set(direction, (answersCount.get(direction) ?? 0) + 1);
    }

    return {
      aliasLabel: submission.alias.label,
      emoji: submission.alias.emoji,
      isLeaderSelf: submission.isLeaderSelf,
      scores: (submission.scores as StoredScore[]).map((score) => ({
        direction: score.direction,
        rawScore: score.rawScore,
        normalized: score.normalized,
        color: score.color,
        // Для сохранённого Score ответы всегда есть; 1 — безопасный фолбэк.
        answersCount: answersCount.get(score.direction) ?? 1,
      })),
    };
  });
}

export interface LeaderRatingRecord {
  avgScore: number;
  answersCount: number;
}

/** Средняя оценка руководителя по направлению; строка есть только при 2+. */
export async function findLeaderRating(
  cycleId: string,
  direction: Direction = "LEADER",
  db: LeaderDb = prisma,
): Promise<LeaderRatingRecord | null> {
  return db.leaderRating.findUnique({
    where: { cycleId_direction: { cycleId, direction } },
    select: { avgScore: true, answersCount: true },
  });
}

export interface LeaderStepTeamRecord {
  id: string;
  cycleId: string;
  teamId: string;
  doneAt: Date | null;
  feedback: Feedback | null;
}

/** Шаг вместе с командой цикла — для проверки, что шаг принадлежит своей команде. */
export async function findLeaderStepTeam(
  stepId: string,
  db: LeaderDb = prisma,
): Promise<LeaderStepTeamRecord | null> {
  const step = await db.leaderStep.findUnique({
    where: { id: stepId },
    select: {
      id: true,
      cycleId: true,
      doneAt: true,
      feedback: true,
      cycle: { select: { teamId: true } },
    },
  });

  if (!step) return null;

  return {
    id: step.id,
    cycleId: step.cycleId,
    teamId: step.cycle.teamId,
    doneAt: step.doneAt,
    feedback: step.feedback,
  };
}

/** Отметка «сделал»: null снимает отметку. */
export async function updateLeaderStepDone(
  stepId: string,
  doneAt: Date | null,
  db: LeaderDb = prisma,
): Promise<void> {
  await db.leaderStep.update({ where: { id: stepId }, data: { doneAt } });
}

/** Оценка полезности шага: null снимает оценку. */
export async function updateLeaderStepFeedback(
  stepId: string,
  feedback: Feedback | null,
  db: LeaderDb = prisma,
): Promise<void> {
  await db.leaderStep.update({ where: { id: stepId }, data: { feedback } });
}
