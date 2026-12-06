import type { Feedback, Prisma, PrismaClient } from "@prisma/client";
import type { Direction, TrafficColor } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";

/**
 * Доступ к сохранённым рекомендациям и журналу LLM.
 *
 * Приватность: здесь нет и не должно быть join к пользователям, псевдонимов,
 * почты и шифрованной связки. Feedback меняется только по membershipId, который
 * принадлежит текущему пользователю. LlmLog не содержит идентификаторов.
 */
export type RecommendationDb = Pick<
  PrismaClient,
  "recommendation" | "llmLog" | "submission"
>;

/** TTL журнала LLM: 30 дней (раздел «Рекомендации через LLM» ТЗ). */
export const LLM_LOG_TTL_DAYS = 30;

export interface RecommendationRecord {
  id: string;
  direction: Direction;
  practiceId: string | null;
  text: string;
  model: string;
  promptVersion: string;
  feedback: Feedback | null;
  createdAt: Date;
}

/** Одна новая рекомендация сотруднику. ownerType всегда SUBMISSION. */
export interface NewRecommendation {
  direction: Direction;
  practiceId: string | null;
  text: string;
  model: string;
  promptVersion: string;
}

/** Минимум анкеты для генерации советов: баллы без ответов и ПДн. */
export interface SubmissionForLlm {
  id: string;
  membershipId: string;
  isLeaderSelf: boolean;
  status: "IN_PROGRESS" | "SUBMITTED";
  scores: Array<{
    direction: Direction;
    rawScore: number;
    normalized: number;
    color: TrafficColor;
  }>;
}

/** Анкета со своими баллами по id. Значения ответов и ПДн не выбираются. */
export async function findSubmissionForLlm(
  submissionId: string,
  db: RecommendationDb = prisma,
): Promise<SubmissionForLlm | null> {
  const submission = await db.submission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      membershipId: true,
      isLeaderSelf: true,
      status: true,
      scores: {
        select: {
          direction: true,
          rawScore: true,
          normalized: true,
          color: true,
        },
      },
    },
  });

  if (!submission) return null;

  return {
    id: submission.id,
    membershipId: submission.membershipId,
    isLeaderSelf: submission.isLeaderSelf,
    status: submission.status,
    scores: submission.scores,
  };
}

const recommendationSelect = {
  id: true,
  direction: true,
  practiceId: true,
  text: true,
  model: true,
  promptVersion: true,
  feedback: true,
  createdAt: true,
} satisfies Prisma.RecommendationSelect;

/** Сколько рекомендаций уже сохранено для анкеты: нужно для идемпотентности. */
export async function countRecommendationsForSubmission(
  submissionId: string,
  db: RecommendationDb = prisma,
): Promise<number> {
  return db.recommendation.count({ where: { submissionId } });
}

/** Запись рекомендаций сотруднику одной пачкой. */
export async function createRecommendations(
  submissionId: string,
  items: readonly NewRecommendation[],
  db: RecommendationDb = prisma,
): Promise<number> {
  if (items.length === 0) return 0;

  const result = await db.recommendation.createMany({
    data: items.map((item) => ({
      ownerType: "SUBMISSION",
      submissionId,
      direction: item.direction,
      practiceId: item.practiceId,
      text: item.text,
      model: item.model,
      promptVersion: item.promptVersion,
    })),
  });

  return result.count;
}

/** Рекомендации своей анкеты в порядке создания. */
export async function findRecommendationsForSubmission(
  submissionId: string,
  db: RecommendationDb = prisma,
): Promise<RecommendationRecord[]> {
  return db.recommendation.findMany({
    where: { submissionId },
    orderBy: { createdAt: "asc" },
    select: recommendationSelect,
  });
}

/**
 * Оценка «Полезно / Не очень». Обновляем только рекомендацию, чья анкета
 * принадлежит переданному membershipId: чужую оценку поставить нельзя.
 */
export async function setRecommendationFeedback(
  input: { recommendationId: string; membershipId: string; feedback: Feedback },
  db: RecommendationDb = prisma,
): Promise<boolean> {
  const result = await db.recommendation.updateMany({
    where: {
      id: input.recommendationId,
      submission: { membershipId: input.membershipId },
    },
    data: { feedback: input.feedback },
  });

  return result.count > 0;
}

export interface NewLlmLog {
  requestHash: string;
  promptVersion: string;
  response: Prisma.InputJsonValue;
}

/** Запись журнала LLM. Идентификаторы пользователя сюда не попадают. */
export async function createLlmLog(
  input: NewLlmLog,
  db: RecommendationDb = prisma,
): Promise<string> {
  const created = await db.llmLog.create({
    data: {
      requestHash: input.requestHash,
      promptVersion: input.promptVersion,
      response: input.response,
    },
    select: { id: true },
  });

  return created.id;
}

/** Оппортунистическая очистка журнала: удаляет записи старше TTL. */
export async function deleteExpiredLlmLogs(
  before: Date,
  db: RecommendationDb = prisma,
): Promise<number> {
  const result = await db.llmLog.deleteMany({ where: { createdAt: { lt: before } } });
  return result.count;
}
