import { Prisma } from "@prisma/client";
import { can } from "@/core/access/policy";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";
import { calculateScores } from "@/core/scoring/scoring";
import type { AnswerInput } from "@/core/scoring/types";
import {
  firstUnansweredIndex,
  progress as computeProgress,
  type SurveyProgress,
} from "@/core/survey/progress";
import { isQuestionAllowed, questionsForSubmission } from "@/core/survey/questions";
import type { LeaderCycleSummary, SurveyState } from "@/core/survey/types";
import { isAnswerValue } from "@/core/survey/types";
import { cycleWindowEnd, isCycleOpen } from "@/core/survey/window";
import { teamReadiness } from "@/core/team/rules";
import { prisma } from "@/db/prisma";
import {
  findActiveCycleForTeam,
  findActiveMembershipWithAlias,
  findCycleById,
  findLeaderCycleSummary,
  findSubmission,
  findSubmissionWithSurvey,
  findSubmittableMemberships,
  upsertAnswer,
  type CycleRecord,
  type SubmissionWithSurvey,
} from "@/db/survey/repository";
import { getActorContext } from "../auth/actor";
import { ensureLeaderStepsForCycle } from "../llm/leader-steps";
import { ensureRecommendationsForSubmission } from "../llm/service";
import { notifySurveyNew } from "../notifications/service";
import { recomputeLeaderRatings } from "./leader-ratings";

export type SurveyErrorCode =
  | "NOT_AUTHENTICATED"
  | "NOT_LEADER"
  | "TEAM_NOT_FOUND"
  | "TEAM_NOT_READY"
  | "CYCLE_NOT_FOUND"
  | "CYCLE_ACTIVE"
  | "WINDOW_CLOSED"
  | "NO_SUBMISSION"
  | "SUBMISSION_COMPLETED"
  | "QUESTION_NOT_ALLOWED"
  | "INVALID_VALUE"
  | "INCOMPLETE"
  | "INTERNAL";

export interface SurveyError {
  ok: false;
  code: SurveyErrorCode;
  message: string;
}

export type SurveyResult<T> = { ok: true; data: T } | SurveyError;

class SurveyServiceError extends Error {
  readonly code: SurveyErrorCode;

  constructor(code: SurveyErrorCode, message: string) {
    super(message);
    this.name = "SurveyServiceError";
    this.code = code;
  }
}

function ok<T>(data: T): SurveyResult<T> {
  return { ok: true, data };
}

function fail(code: SurveyErrorCode, message: string): SurveyError {
  return { ok: false, code, message };
}

function toSurveyError(error: unknown): SurveyError {
  if (error instanceof SurveyServiceError) {
    return fail(error.code, error.message);
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return fail(
        "CYCLE_ACTIVE",
        "Опрос уже запущен. Обнови страницу, чтобы увидеть текущий цикл.",
      );
    }

    if (error.code === "P2034") {
      return fail("INTERNAL", "Не удалось сохранить изменения. Попробуй ещё раз.");
    }
  }

  return fail("INTERNAL", "Не удалось выполнить действие. Попробуй ещё раз.");
}

function isRetryable(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2002" || error.code === "P2034")
  );
}

export interface StartedCycle {
  cycleId: string;
  created: boolean;
  windowEndsAt: Date;
  submissions: number;
}

/**
 * Запуск цикла руководителем.
 *
 * - только LEADER своей команды;
 * - нужно 1+ принятых приглашений (роль MEMBER, статус ACTIVE);
 * - один ACTIVE-цикл на команду гарантирует частичный уникальный индекс;
 * - повторный запуск идемпотентен и возвращает существующий цикл;
 * - submission создаётся только ACTIVE-участникам с псевдонимом,
 *   руководителю — с isLeaderSelf = true.
 */
export async function startCycle(
  userId: string,
  now: Date = new Date(),
): Promise<SurveyResult<StartedCycle>> {
  const actor = await getActorContext(userId);

  if (!actor) {
    return fail("NOT_AUTHENTICATED", "Сначала войди в аккаунт");
  }

  if (!can(actor, "create:cycle", { teamId: actor.teamId ?? undefined })) {
    return fail("NOT_LEADER", "Запустить опрос может только руководитель команды");
  }

  await closeExpiredCycles(now);

  const windowEndsAt = cycleWindowEnd(now);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const started = await prisma.$transaction(
        async (tx) => {
            const team = await tx.team.findUnique({
              where: { id: actor.teamId ?? "" },
              select: { id: true },
            });

            if (!team) {
              throw new SurveyServiceError("TEAM_NOT_FOUND", "Команда не найдена");
            }

            const existing = await findActiveCycleForTeam(team.id, tx);

            if (existing) {
              const submissions = await tx.submission.count({
                where: { cycleId: existing.id },
              });

              return {
                cycleId: existing.id,
                created: false,
                windowEndsAt: existing.windowEndsAt,
                submissions,
              };
            }

            const acceptedMembers = await tx.membership.count({
              where: { teamId: team.id, status: "ACTIVE", role: "MEMBER" },
            });
            const readiness = teamReadiness(acceptedMembers);

            if (!readiness.ready) {
              throw new SurveyServiceError(
                "TEAM_NOT_READY",
                `Нужно ещё ${readiness.remaining} принятых приглашений`,
              );
            }

            const template = await tx.surveyTemplate.findFirst({
              where: { isActive: true },
              orderBy: { createdAt: "desc" },
              select: { id: true },
            });

            if (!template) {
              throw new SurveyServiceError(
                "INTERNAL",
                "Шаблон опроса не найден. Проверь seed базы.",
              );
            }

            const cycle = await tx.surveyCycle.create({
              data: {
                teamId: team.id,
                templateId: template.id,
                startsAt: now,
                windowEndsAt,
                status: "ACTIVE",
              },
              select: { id: true },
            });

            const memberships = await findSubmittableMemberships(team.id, tx);

            if (memberships.length > 0) {
              await tx.submission.createMany({
                data: memberships.map((membership) => ({
                  cycleId: cycle.id,
                  membershipId: membership.id,
                  aliasId: membership.aliasId,
                  isLeaderSelf: membership.role === "LEADER",
                })),
              });
            }

            await tx.auditLog.create({
              data: {
                event: "survey.cycle_started",
                actorId: userId,
                entity: "SurveyCycle",
                meta: { teamId: team.id, cycleId: cycle.id, submissions: memberships.length },
              },
            });

            return {
              cycleId: cycle.id,
              created: true,
              windowEndsAt,
              submissions: memberships.length,
            };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      if (started.created) {
        await notifySurveyNewQuietly(started.cycleId, actor.teamId ?? "");
      }

      return ok(started);
    } catch (error) {
      if (isRetryable(error) && attempt < 2) continue;

      return toSurveyError(error);
    }
  }

  return fail("INTERNAL", "Не удалось запустить опрос. Попробуй ещё раз.");
}

/**
 * Перезапуск цикла руководителем: закрываем текущий ACTIVE-цикл (если есть) и
 * сразу создаём новый со всеми текущими участниками. Нужно, когда в команду
 * пришли новые люди или предыдущее окно хочется начать заново.
 */
export async function restartCycle(
  userId: string,
  now: Date = new Date(),
): Promise<SurveyResult<StartedCycle>> {
  const actor = await getActorContext(userId);

  if (!actor) {
    return fail("NOT_AUTHENTICATED", "Сначала войди в аккаунт");
  }

  if (!can(actor, "create:cycle", { teamId: actor.teamId ?? undefined })) {
    return fail("NOT_LEADER", "Перезапустить опрос может только руководитель команды");
  }

  const teamId = actor.teamId ?? "";

  await closeExpiredCycles(now);

  const closed = await prisma.surveyCycle.updateMany({
    where: { teamId, status: "ACTIVE" },
    data: { status: "CLOSED" },
  });

  if (closed.count > 0) {
    await prisma.auditLog.create({
      data: {
        event: "survey.cycle_restarted",
        actorId: userId,
        entity: "SurveyCycle",
        meta: { teamId, closed: closed.count },
      },
    });
  }

  return startCycle(userId, now);
}

/**
 * Ленивое создание анкеты участнику, который присоединился к команде уже после
 * старта активного цикла. Работает только в открытом окне и только для
 * ACTIVE-участника с псевдонимом. Уникальность (cycleId, membershipId)
 * защищает от дублей при параллельных вызовах.
 */
async function ensureSubmission(
  cycle: CycleRecord,
  membershipId: string,
  now: Date,
): Promise<void> {
  if (!isCycleOpen(cycle, now)) return;

  const membership = await findActiveMembershipWithAlias(membershipId);

  if (!membership) return;

  try {
    await prisma.submission.create({
      data: {
        cycleId: cycle.id,
        membershipId: membership.id,
        aliasId: membership.aliasId,
        isLeaderSelf: membership.role === "LEADER",
      },
    });
  } catch (error) {
    // P2002 — анкету уже создали параллельно, это ожидаемо.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return;
    }

    throw error;
  }
}

/**
 * Массовое ленивое до-создание анкет всем текущим `ACTIVE`-участникам с
 * псевдонимом. Нужно, чтобы счётчики цикла («Отправили X из Y») отражали
 * актуальный состав команды: участник, присоединившийся уже после старта, должен
 * попасть в знаменатель ещё до открытия опроса. Идемпотентно за счёт
 * `skipDuplicates` по уникальному (cycleId, membershipId). Работает только в
 * открытом окне цикла; руководитель тоже получает анкету (`isLeaderSelf`).
 */
export async function ensureCycleSubmissions(
  cycleId: string,
  teamId: string,
  now: Date = new Date(),
): Promise<void> {
  const cycle = await findCycleById(cycleId);

  if (!cycle || cycle.teamId !== teamId || !isCycleOpen(cycle, now)) return;

  const memberships = await findSubmittableMemberships(teamId);

  if (memberships.length === 0) return;

  await prisma.submission.createMany({
    data: memberships.map((membership) => ({
      cycleId,
      membershipId: membership.id,
      aliasId: membership.aliasId,
      isLeaderSelf: membership.role === "LEADER",
    })),
    skipDuplicates: true,
  });
}

function buildSurveyState(record: SubmissionWithSurvey, now: Date): SurveyState {
  const questions = questionsForSubmission(record.questions, record.submission.isLeaderSelf);
  const allowedIds = new Set(questions.map((question) => question.id));
  const answers = record.answers.filter((answer) => allowedIds.has(answer.questionId));

  return {
    cycleId: record.cycle.id,
    startsAt: record.cycle.startsAt,
    windowEndsAt: record.cycle.windowEndsAt,
    isLeaderSelf: record.submission.isLeaderSelf,
    status: record.submission.status,
    submittedAt: record.submission.submittedAt,
    totalSeconds: record.submission.totalSeconds,
    questions,
    answers,
    progress: computeProgress(questions, answers),
    currentIndex:
      record.submission.status === "SUBMITTED"
        ? null
        : firstUnansweredIndex(questions, answers),
    windowOpen: isCycleOpen(record.cycle, now),
  };
}

/**
 * Состояние опроса для текущего пользователя.
 * Без cycleId берётся активный цикл его команды; null — активного опроса нет.
 */
export async function getSurveyState(
  userId: string,
  cycleId?: string,
  now: Date = new Date(),
): Promise<SurveyResult<SurveyState | null>> {
  const actor = await getActorContext(userId);

  if (!actor) {
    return fail("NOT_AUTHENTICATED", "Сначала войди в аккаунт");
  }

  const membershipId = actor.membershipId;

  if (!membershipId) {
    return fail("NO_SUBMISSION", "Ты не участвуешь в команде");
  }

  await closeExpiredCycles(now);

  const cycle = cycleId
    ? await findCycleById(cycleId)
    : await findActiveCycleForTeam(actor.teamId ?? "");

  if (!cycle) {
    return ok(null);
  }

  if (cycle.teamId !== actor.teamId) {
    return fail("NO_SUBMISSION", "Этот опрос относится к другой команде");
  }

  let record = await findSubmissionWithSurvey(cycle.id, membershipId);

  // Ленивое создание анкеты для тех, кто присоединился после старта цикла.
  if (!record) {
    await ensureSubmission(cycle, membershipId, now);
    record = await findSubmissionWithSurvey(cycle.id, membershipId);
  }

  if (!record) {
    return fail("NO_SUBMISSION", "Для тебя нет опроса в этом цикле");
  }

  return ok(buildSurveyState(record, now));
}

export interface SurveyIndicator {
  hasActiveCycle: boolean;
  /** Активный опрос открыт, а пользователь ещё не отправил ответы. */
  pending: boolean;
  cycleId: string | null;
}

/**
 * Лёгкий индикатор для навигации и баннера: идёт ли активный опрос и не отправил
 * ли его пользователь. Анкету не создаёт — только читает.
 */
export async function getSurveyIndicator(
  userId: string,
  now: Date = new Date(),
): Promise<SurveyIndicator> {
  const actor = await getActorContext(userId);

  if (!actor || !actor.teamId) {
    return { hasActiveCycle: false, pending: false, cycleId: null };
  }

  const cycle = await findActiveCycleForTeam(actor.teamId);

  if (!cycle || !isCycleOpen(cycle, now)) {
    return { hasActiveCycle: false, pending: false, cycleId: null };
  }

  const submission = actor.membershipId
    ? await findSubmission(cycle.id, actor.membershipId)
    : null;

  return {
    hasActiveCycle: true,
    pending: submission?.status !== "SUBMITTED",
    cycleId: cycle.id,
  };
}

export interface SaveAnswerInput {
  cycleId: string;
  questionId: string;
  value: number;
}

export interface SaveAnswerResult {
  progress: SurveyProgress;
}

/**
 * Автосохранение ответа. Разрешено только в открытом окне, только на свои
 * вопросы и только до отправки. Ответы и значения в логи не пишутся.
 */
export async function saveAnswer(
  userId: string,
  input: SaveAnswerInput,
  now: Date = new Date(),
): Promise<SurveyResult<SaveAnswerResult>> {
  if (!isAnswerValue(input.value)) {
    return fail("INVALID_VALUE", "Ответ должен быть целым числом от 1 до 5");
  }

  const actor = await getActorContext(userId);

  if (!actor) {
    return fail("NOT_AUTHENTICATED", "Сначала войди в аккаунт");
  }

  const membershipId = actor.membershipId;

  if (!membershipId) {
    return fail("NO_SUBMISSION", "Ты не участвуешь в команде");
  }

  const record = await findSubmissionWithSurvey(input.cycleId, membershipId);

  if (!record) {
    return fail("NO_SUBMISSION", "Для тебя нет опроса в этом цикле");
  }

  if (record.submission.status === "SUBMITTED") {
    return fail("SUBMISSION_COMPLETED", "Опрос уже отправлен");
  }

  if (!isCycleOpen(record.cycle, now)) {
    await closeExpiredCycles(now);
    return fail("WINDOW_CLOSED", "Окно опроса закрыто. Ответы больше не принимаются");
  }

  const question = record.questions.find((item) => item.id === input.questionId);

  if (!question || !isQuestionAllowed(question, record.submission.isLeaderSelf)) {
    return fail("QUESTION_NOT_ALLOWED", "Этот вопрос недоступен в твоей анкете");
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Блокируем строку на время записи: отправка не должна обогнать ответ.
      const lock = await tx.submission.updateMany({
        where: { id: record.submission.id, status: "IN_PROGRESS" },
        data: { status: "IN_PROGRESS" },
      });

      if (lock.count === 0) {
        throw new SurveyServiceError("SUBMISSION_COMPLETED", "Опрос уже отправлен");
      }

      await upsertAnswer(tx, record.submission.id, input.questionId, input.value);
    });
  } catch (error) {
    return toSurveyError(error);
  }

  const questions = questionsForSubmission(record.questions, record.submission.isLeaderSelf);
  const answers = [
    ...record.answers.filter((answer) => answer.questionId !== input.questionId),
    { questionId: input.questionId, value: input.value },
  ];

  return ok({ progress: computeProgress(questions, answers) });
}

export interface SubmitSurveyResult {
  submitted: boolean;
  totalSeconds: number;
  directions: number;
  submissionId: string;
}

/**
 * Генерация советов после коммита отправки.
 * Сбой провайдера или БД не должен ломать отправку: пользователь в худшем
 * случае увидит фолбэк из практик, построенный при открытии результата.
 */
async function generateRecommendationsQuietly(submissionId: string): Promise<void> {
  try {
    await ensureRecommendationsForSubmission(submissionId);
  } catch {
    // Ничего не логируем: ответы и баллы в логи не пишутся.
  }
}

/**
 * Генерация трёх шагов руководителю. Пока ответивших меньше 4, сервис вернёт
 * INSUFFICIENT и ничего не сохранит; иначе шаги создаются один раз на цикл.
 */
async function generateLeaderStepsQuietly(cycleId: string): Promise<void> {
  try {
    await ensureLeaderStepsForCycle(cycleId);
  } catch {
    // Шаги можно до-сгенерировать позже при открытии кабинета руководителя.
  }
}

/**
 * Уведомление о новом опросе. Сбой доставки не должен ломать запуск цикла:
 * повторить можно при следующем запуске (дедуп по ключу защищает от дублей).
 */
async function notifySurveyNewQuietly(cycleId: string, teamId: string): Promise<void> {
  if (!teamId) return;

  try {
    await notifySurveyNew({ cycleId, teamId });
  } catch {
    // Уведомления не должны ломать запуск цикла.
  }
}

/**
 * Серверная отправка: проверка полноты, расчёт баллов только на сервере,
 * запись Score, статуса SUBMITTED и totalSeconds, пересчёт LeaderRating.
 * Поздняя отправка после windowEndsAt отклоняется.
 *
 * Советы LLM генерируются после коммита транзакции, вне неё.
 */
export async function submitSurvey(
  userId: string,
  input: { cycleId: string },
  now: Date = new Date(),
): Promise<SurveyResult<SubmitSurveyResult>> {
  const actor = await getActorContext(userId);

  if (!actor) {
    return fail("NOT_AUTHENTICATED", "Сначала войди в аккаунт");
  }

  const membershipId = actor.membershipId;

  if (!membershipId) {
    return fail("NO_SUBMISSION", "Ты не участвуешь в команде");
  }

  await closeExpiredCycles(now);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const data = await prisma.$transaction(
        async (tx) => {
          const record = await findSubmissionWithSurvey(input.cycleId, membershipId, tx);

          if (!record) {
            throw new SurveyServiceError("NO_SUBMISSION", "Для тебя нет опроса в этом цикле");
          }

          if (record.submission.status === "SUBMITTED") {
            throw new SurveyServiceError("SUBMISSION_COMPLETED", "Опрос уже отправлен");
          }

          if (!isCycleOpen(record.cycle, now)) {
            throw new SurveyServiceError(
              "WINDOW_CLOSED",
              "Окно опроса закрыто. Отправить ответы уже нельзя",
            );
          }

          const lock = await tx.submission.updateMany({
            where: { id: record.submission.id, status: "IN_PROGRESS" },
            data: { status: "IN_PROGRESS" },
          });

          if (lock.count === 0) {
            throw new SurveyServiceError("SUBMISSION_COMPLETED", "Опрос уже отправлен");
          }

          const questions = questionsForSubmission(
            record.questions,
            record.submission.isLeaderSelf,
          );
          const answersById = new Map(
            record.answers.map((answer) => [answer.questionId, answer.value]),
          );
          const missing = questions.filter((question) => !answersById.has(question.id));

          if (missing.length > 0) {
            throw new SurveyServiceError(
              "INCOMPLETE",
              `Осталось ответить на ${missing.length} из ${questions.length} вопросов`,
            );
          }

          const answerInputs: AnswerInput[] = [];

          for (const question of questions) {
            const value = answersById.get(question.id);

            if (value === undefined) {
              throw new SurveyServiceError("INCOMPLETE", "Ответы заполнены не полностью");
            }

            answerInputs.push({
              direction: question.direction,
              value,
              reverseScored: question.reverseScored,
            });
          }

          const scores = calculateScores(answerInputs, DEFAULT_SCORING_CONFIG);

          if (scores.length === 0) {
            throw new SurveyServiceError("INCOMPLETE", "Недостаточно ответов для расчёта");
          }

          await tx.score.createMany({
            data: scores.map((score) => ({
              submissionId: record.submission.id,
              direction: score.direction,
              rawScore: score.rawScore,
              normalized: score.normalized,
              color: score.color,
            })),
            skipDuplicates: true,
          });

          const totalSeconds = Math.max(
            0,
            Math.round((now.getTime() - record.submission.startedAt.getTime()) / 1000),
          );

          await tx.submission.update({
            where: { id: record.submission.id },
            data: { status: "SUBMITTED", submittedAt: now, totalSeconds },
          });

          await recomputeLeaderRatings(tx, [input.cycleId]);

          await tx.auditLog.create({
            data: {
              event: "survey.submitted",
              actorId: userId,
              entity: "SurveyCycle",
              meta: {
                cycleId: input.cycleId,
                isLeaderSelf: record.submission.isLeaderSelf,
              },
            },
          });

          return {
            submitted: true,
            totalSeconds,
            directions: scores.length,
            submissionId: record.submission.id,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      await generateRecommendationsQuietly(data.submissionId);
      await generateLeaderStepsQuietly(input.cycleId);

      return ok(data);
    } catch (error) {
      if (isRetryable(error) && attempt < 2) continue;

      return toSurveyError(error);
    }
  }

  return fail("INTERNAL", "Не удалось отправить опрос. Попробуй ещё раз.");
}

/**
 * Закрытие истёкших циклов. В MVP вызывается оппортунистически из сервисов:
 * worker/cron появится в задаче 17. Незавершённые submission остаются
 * IN_PROGRESS как история и в агрегатах не учитываются.
 */
export async function closeExpiredCycles(now: Date = new Date()): Promise<{ closed: number }> {
  const result = await prisma.surveyCycle.updateMany({
    where: { status: "ACTIVE", windowEndsAt: { lt: now } },
    data: { status: "CLOSED" },
  });

  if (result.count > 0) {
    await prisma.auditLog.create({
      data: {
        event: "survey.cycles_closed",
        entity: "SurveyCycle",
        meta: { closed: result.count },
      },
    });
  }

  return { closed: result.count };
}

/**
 * Сводка цикла для руководителя: только счётчики, без псевдонимов.
 *
 * Перед подсчётом до-создаём анкеты всем текущим `ACTIVE`-участникам с
 * псевдонимом, чтобы знаменатель «X из Y» отражал актуальный состав команды, а
 * не только тех, кто был в команде на момент старта. Включая руководителя —
 * осознанное решение (см. HANDOVER).
 */
export async function getLeaderCycleSummary(
  userId: string,
  now: Date = new Date(),
): Promise<LeaderCycleSummary | null> {
  const actor = await getActorContext(userId);

  if (!actor || actor.role !== "LEADER") return null;

  await closeExpiredCycles(now);

  const teamId = actor.teamId ?? "";
  const summary = await findLeaderCycleSummary(teamId);

  if (summary && summary.status === "ACTIVE") {
    await ensureCycleSubmissions(summary.cycleId, teamId, now);
    return findLeaderCycleSummary(teamId);
  }

  return summary;
}
