import type {
  InstrumentKind,
  InstrumentVisibility,
  PrismaClient,
} from "@prisma/client";
import { prisma } from "@/db/prisma";

/**
 * Доступ к данным психологических тестов.
 *
 * Репозиторий сотрудника: каталог, вопросы, интерпретации, попытки, ответы,
 * баллы и переключатель «показать руководителю». Персональные данные здесь не
 * читаются: попытки принадлежат `userId`, но наружу отдаются без email и имён.
 * Read-модель руководителя — в отдельном `leader-repository.ts`.
 */
export type InstrumentDb = Pick<
  PrismaClient,
  | "instrument"
  | "instrumentQuestion"
  | "instrumentAttempt"
  | "instrumentAnswer"
  | "instrumentScore"
  | "instrumentInterpretation"
  | "instrumentShare"
>;

export type AttemptStatusValue = "IN_PROGRESS" | "COMPLETED";

export interface InstrumentRecord {
  id: string;
  key: string;
  kind: InstrumentKind;
  title: string;
  description: string;
  version: string;
  estimatedMinutes: number;
  visibility: InstrumentVisibility;
  leaderOnly: boolean;
  recurring: boolean;
  isActive: boolean;
}

const instrumentSelect = {
  id: true,
  key: true,
  kind: true,
  title: true,
  description: true,
  version: true,
  estimatedMinutes: true,
  visibility: true,
  leaderOnly: true,
  recurring: true,
  isActive: true,
} as const;

export interface InstrumentQuestionRecord {
  id: string;
  axis: string;
  sortOrder: number;
  text: string;
  reverseScored: boolean;
}

export interface InstrumentInterpretationRecord {
  axis: string;
  version: string;
  minScore: number;
  maxScore: number;
  label: string;
  text: string;
}

export interface InstrumentAttemptRecord {
  id: string;
  instrumentId: string;
  userId: string;
  status: AttemptStatusValue;
  startedAt: Date;
  completedAt: Date | null;
  totalSeconds: number | null;
}

const attemptSelect = {
  id: true,
  instrumentId: true,
  userId: true,
  status: true,
  startedAt: true,
  completedAt: true,
  totalSeconds: true,
} as const;

export interface InstrumentScoreRecord {
  axis: string;
  rawScore: number;
  normalized: number;
  band: string | null;
}

export async function findActiveInstruments(
  db: InstrumentDb = prisma,
): Promise<InstrumentRecord[]> {
  return db.instrument.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: instrumentSelect,
  });
}

export async function findInstrumentByKey(
  key: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentRecord | null> {
  return db.instrument.findUnique({ where: { key }, select: instrumentSelect });
}

export async function findInstrumentById(
  id: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentRecord | null> {
  return db.instrument.findUnique({ where: { id }, select: instrumentSelect });
}

export async function findInstrumentQuestions(
  instrumentId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentQuestionRecord[]> {
  return db.instrumentQuestion.findMany({
    where: { instrumentId },
    orderBy: { sortOrder: "asc" },
    select: { id: true, axis: true, sortOrder: true, text: true, reverseScored: true },
  });
}

export async function findInstrumentInterpretations(
  instrumentId: string,
  version: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentInterpretationRecord[]> {
  return db.instrumentInterpretation.findMany({
    where: { instrumentId, version },
    select: { axis: true, version: true, minScore: true, maxScore: true, label: true, text: true },
  });
}

export async function findAttemptsForUser(
  userId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentAttemptRecord[]> {
  return db.instrumentAttempt.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    select: attemptSelect,
  });
}

export async function findActiveAttempt(
  userId: string,
  instrumentId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentAttemptRecord | null> {
  return db.instrumentAttempt.findFirst({
    where: { userId, instrumentId, status: "IN_PROGRESS" },
    orderBy: { startedAt: "desc" },
    select: attemptSelect,
  });
}

export async function findLatestCompletedAttempt(
  userId: string,
  instrumentId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentAttemptRecord | null> {
  return db.instrumentAttempt.findFirst({
    where: { userId, instrumentId, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: attemptSelect,
  });
}

export async function findAttemptById(
  attemptId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentAttemptRecord | null> {
  return db.instrumentAttempt.findUnique({ where: { id: attemptId }, select: attemptSelect });
}

export async function createAttempt(
  userId: string,
  instrumentId: string,
  db: InstrumentDb = prisma,
): Promise<{ id: string }> {
  return db.instrumentAttempt.create({
    data: { userId, instrumentId },
    select: { id: true },
  });
}

export async function upsertAnswer(
  attemptId: string,
  questionId: string,
  value: number,
  db: InstrumentDb = prisma,
): Promise<void> {
  await db.instrumentAnswer.upsert({
    where: { attemptId_questionId: { attemptId, questionId } },
    create: { attemptId, questionId, value },
    update: { value },
  });
}

export async function findAnswersForAttempt(
  attemptId: string,
  db: InstrumentDb = prisma,
): Promise<{ questionId: string; value: number }[]> {
  return db.instrumentAnswer.findMany({
    where: { attemptId },
    select: { questionId: true, value: true },
  });
}

export async function findScoresForAttempt(
  attemptId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentScoreRecord[]> {
  return db.instrumentScore.findMany({
    where: { attemptId },
    select: { axis: true, rawScore: true, normalized: true, band: true },
  });
}

export interface InstrumentScoreWrite {
  axis: string;
  rawScore: number;
  normalized: number;
  band: string | null;
}

/** Завершение попытки: статус, время и баллы по осям. Вызывается в транзакции. */
export async function completeAttempt(
  attemptId: string,
  scores: readonly InstrumentScoreWrite[],
  totalSeconds: number | null,
  db: InstrumentDb = prisma,
): Promise<void> {
  await db.instrumentAttempt.update({
    where: { id: attemptId },
    data: { status: "COMPLETED", completedAt: new Date(), totalSeconds },
  });

  await db.instrumentScore.deleteMany({ where: { attemptId } });

  if (scores.length > 0) {
    await db.instrumentScore.createMany({
      data: scores.map((score) => ({
        attemptId,
        axis: score.axis,
        rawScore: score.rawScore,
        normalized: score.normalized,
        band: score.band,
      })),
    });
  }
}

export interface InstrumentShareRecord {
  instrumentId: string;
  sharedWithLeader: boolean;
}

export async function findSharesForUser(
  userId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentShareRecord[]> {
  return db.instrumentShare.findMany({
    where: { userId },
    select: { instrumentId: true, sharedWithLeader: true },
  });
}

export async function findShare(
  userId: string,
  instrumentId: string,
  db: InstrumentDb = prisma,
): Promise<InstrumentShareRecord | null> {
  return db.instrumentShare.findUnique({
    where: { userId_instrumentId: { userId, instrumentId } },
    select: { instrumentId: true, sharedWithLeader: true },
  });
}

export async function upsertShare(
  userId: string,
  instrumentId: string,
  sharedWithLeader: boolean,
  db: InstrumentDb = prisma,
): Promise<void> {
  await db.instrumentShare.upsert({
    where: { userId_instrumentId: { userId, instrumentId } },
    create: { userId, instrumentId, sharedWithLeader },
    update: { sharedWithLeader },
  });
}

/** Активные методики, которые сотрудник может открыть руководителю. */
export async function findShareableInstrumentIds(
  db: InstrumentDb = prisma,
): Promise<string[]> {
  const instruments = await db.instrument.findMany({
    where: { isActive: true, visibility: "SELF_OR_SHARED" },
    select: { id: true },
  });

  return instruments.map((instrument) => instrument.id);
}

/**
 * Активные `SELF_OR_SHARED`-методики, по которым у пользователя есть завершённая
 * попытка. Только их имеет смысл открывать руководителю: незавершённый тест
 * ничего не добавляет в открытый профиль и раньше приводил к «открыто, но пусто».
 */
export async function findShareableInstrumentIdsWithCompletedAttempts(
  userId: string,
  db: InstrumentDb = prisma,
): Promise<string[]> {
  const instruments = await db.instrument.findMany({
    where: {
      isActive: true,
      visibility: "SELF_OR_SHARED",
      attempts: { some: { userId, status: "COMPLETED" } },
    },
    select: { id: true },
  });

  return instruments.map((instrument) => instrument.id);
}

/**
 * Массовое открытие/закрытие аккаунта: один статус сразу для всех методик с
 * видимостью `SELF_OR_SHARED`. Индивидуальные переключатели остаются и могут
 * быть переопределены позже.
 */
export async function setSharesForInstruments(
  userId: string,
  instrumentIds: readonly string[],
  sharedWithLeader: boolean,
  db: InstrumentDb = prisma,
): Promise<void> {
  for (const instrumentId of instrumentIds) {
    await upsertShare(userId, instrumentId, sharedWithLeader, db);
  }
}
