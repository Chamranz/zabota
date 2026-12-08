import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  CycleStatusValue,
  LeaderCycleSummary,
  SurveyAnswerView,
  SurveyQuestionView,
} from "@/core/survey/types";
import { prisma } from "@/db/prisma";

/**
 * Подмножество делегатов Prisma, общее для обычного клиента и транзакции.
 * Позволяет переиспользовать чтения внутри `$transaction`.
 */
export type SurveyDb = Pick<
  PrismaClient,
  "surveyCycle" | "surveyTemplate" | "submission" | "answer" | "question" | "membership"
>;

export interface CycleRecord {
  id: string;
  teamId: string;
  templateId: string;
  startsAt: Date;
  windowEndsAt: Date;
  status: CycleStatusValue;
}

const cycleSelect = {
  id: true,
  teamId: true,
  templateId: true,
  startsAt: true,
  windowEndsAt: true,
  status: true,
} satisfies Prisma.SurveyCycleSelect;

export async function findCycleById(
  cycleId: string,
  db: SurveyDb = prisma,
): Promise<CycleRecord | null> {
  return db.surveyCycle.findUnique({ where: { id: cycleId }, select: cycleSelect });
}

export async function findActiveCycleForTeam(
  teamId: string,
  db: SurveyDb = prisma,
): Promise<CycleRecord | null> {
  return db.surveyCycle.findFirst({
    where: { teamId, status: "ACTIVE" },
    orderBy: { startsAt: "desc" },
    select: cycleSelect,
  });
}

export async function findLatestCycleForTeam(
  teamId: string,
  db: SurveyDb = prisma,
): Promise<CycleRecord | null> {
  return db.surveyCycle.findFirst({
    where: { teamId },
    orderBy: { startsAt: "desc" },
    select: cycleSelect,
  });
}

export interface SubmittableMembership {
  id: string;
  role: "LEADER" | "MEMBER";
  aliasId: string;
}

/**
 * Участники, которым можно создать submission: ACTIVE и с псевдонимом.
 * Отзыв согласия удаляет AliasAssignment, поэтому такие люди в цикл не попадают.
 */
export async function findSubmittableMemberships(
  teamId: string,
  db: SurveyDb = prisma,
): Promise<SubmittableMembership[]> {
  const memberships = await db.membership.findMany({
    where: {
      teamId,
      status: "ACTIVE",
      aliasAssignment: { isNot: null },
    },
    select: {
      id: true,
      role: true,
      aliasAssignment: { select: { aliasId: true } },
    },
  });

  return memberships.flatMap((membership) => {
    const aliasId = membership.aliasAssignment?.aliasId;
    return aliasId ? [{ id: membership.id, role: membership.role, aliasId }] : [];
  });
}

/**
 * Один ACTIVE-участник с назначенным псевдонимом. Нужен для ленивого создания
 * анкеты тем, кто присоединился к команде уже после старта активного цикла.
 */
export async function findActiveMembershipWithAlias(
  membershipId: string,
  db: SurveyDb = prisma,
): Promise<SubmittableMembership | null> {
  const membership = await db.membership.findFirst({
    where: { id: membershipId, status: "ACTIVE", aliasAssignment: { isNot: null } },
    select: {
      id: true,
      role: true,
      aliasAssignment: { select: { aliasId: true } },
    },
  });

  const aliasId = membership?.aliasAssignment?.aliasId;
  return membership && aliasId
    ? { id: membership.id, role: membership.role, aliasId }
    : null;
}

export interface SubmissionRecord {
  id: string;
  cycleId: string;
  membershipId: string;
  isLeaderSelf: boolean;
  status: "IN_PROGRESS" | "SUBMITTED";
  startedAt: Date;
  submittedAt: Date | null;
  totalSeconds: number | null;
}

const submissionSelect = {
  id: true,
  cycleId: true,
  membershipId: true,
  isLeaderSelf: true,
  status: true,
  startedAt: true,
  submittedAt: true,
  totalSeconds: true,
} satisfies Prisma.SubmissionSelect;

export async function findSubmission(
  cycleId: string,
  membershipId: string,
  db: SurveyDb = prisma,
): Promise<SubmissionRecord | null> {
  return db.submission.findUnique({
    where: { cycleId_membershipId: { cycleId, membershipId } },
    select: submissionSelect,
  });
}

export interface SubmissionWithSurvey {
  submission: SubmissionRecord;
  cycle: CycleRecord;
  questions: SurveyQuestionView[];
  answers: SurveyAnswerView[];
}

/** Своё submission вместе с вопросами шаблона и уже сохранёнными ответами. */
export async function findSubmissionWithSurvey(
  cycleId: string,
  membershipId: string,
  db: SurveyDb = prisma,
): Promise<SubmissionWithSurvey | null> {
  const submission = await db.submission.findUnique({
    where: { cycleId_membershipId: { cycleId, membershipId } },
    select: {
      ...submissionSelect,
      cycle: { select: cycleSelect },
      answers: { select: { questionId: true, value: true } },
    },
  });

  if (!submission) return null;

  const questions = await db.question.findMany({
    where: { templateId: submission.cycle.templateId },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      direction: true,
      sortOrder: true,
      text: true,
      reverseScored: true,
    },
  });

  return {
    submission: {
      id: submission.id,
      cycleId: submission.cycleId,
      membershipId: submission.membershipId,
      isLeaderSelf: submission.isLeaderSelf,
      status: submission.status,
      startedAt: submission.startedAt,
      submittedAt: submission.submittedAt,
      totalSeconds: submission.totalSeconds,
    },
    cycle: submission.cycle,
    questions,
    answers: submission.answers,
  };
}

export interface QuestionRecord {
  id: string;
  templateId: string;
  direction: "TASKS" | "TEAM" | "LEADER";
  reverseScored: boolean;
}

export async function findQuestionInTemplate(
  questionId: string,
  templateId: string,
  db: SurveyDb = prisma,
): Promise<QuestionRecord | null> {
  return db.question.findFirst({
    where: { id: questionId, templateId },
    select: { id: true, templateId: true, direction: true, reverseScored: true },
  });
}

export async function upsertAnswer(
  db: SurveyDb,
  submissionId: string,
  questionId: string,
  value: number,
): Promise<void> {
  await db.answer.upsert({
    where: { submissionId_questionId: { submissionId, questionId } },
    update: { value },
    create: { submissionId, questionId, value },
  });
}

/**
 * Сводка цикла для руководителя: только счётчики.
 * Здесь нет join к Membership или User — ни псевдонимов, ни личных данных.
 */
export async function findLeaderCycleSummary(
  teamId: string,
  db: SurveyDb = prisma,
): Promise<LeaderCycleSummary | null> {
  const cycle = await findLatestCycleForTeam(teamId, db);
  if (!cycle) return null;

  const groups = await db.submission.groupBy({
    by: ["status"],
    // Только текущие ACTIVE-участники: покинувший команду не попадает в счётчик.
    where: { cycleId: cycle.id, membership: { status: "ACTIVE" } },
    _count: { _all: true },
  });

  const counts = new Map(groups.map((group) => [group.status, group._count._all]));
  const submittedCount = counts.get("SUBMITTED") ?? 0;
  const inProgressCount = counts.get("IN_PROGRESS") ?? 0;

  return {
    cycleId: cycle.id,
    startsAt: cycle.startsAt,
    windowEndsAt: cycle.windowEndsAt,
    status: cycle.status,
    totalSubmissions: submittedCount + inProgressCount,
    submittedCount,
    inProgressCount,
  };
}
