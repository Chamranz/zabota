import { NEEDS_PSYCHOLOGIST_REVIEW } from "@/content/instruments";
import { can } from "@/core/access/policy";
import { findInstrument, instrumentsForRole } from "@/core/instruments/catalog";
import {
  buildTeamProfileView,
  buildTeamRoleMap,
  type TeamProfileView,
  type TeamRoleMapView,
} from "@/core/instruments/leader-view";
import { isShareable } from "@/core/instruments/rules";
import {
  buildSharedMemberProfilesView,
  type SharedMemberProfileView,
} from "@/core/instruments/shared-member-view";
import { scoreInstrument, type AxisScore } from "@/core/instruments/scoring";
import type { InstrumentBand } from "@/core/instruments/types";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";
import {
  buildAxisResults,
  buildProgress,
  nextQuestionIndex,
  type InstrumentAttemptState,
  type InstrumentCatalogItem,
  type InstrumentResultView,
} from "@/core/instruments/view";
import {
  completeAttempt,
  createAttempt,
  findActiveAttempt,
  findActiveInstruments,
  findAnswersForAttempt,
  findAttemptById,
  findAttemptsForUser,
  findInstrumentById,
  findInstrumentByKey,
  findInstrumentInterpretations,
  findInstrumentQuestions,
  findLatestCompletedAttempt,
  findScoresForAttempt,
  findShare,
  findShareableInstrumentIdsWithCompletedAttempts,
  findSharesForUser,
  setSharesForInstruments,
  upsertAnswer,
  upsertShare,
  type InstrumentInterpretationRecord,
} from "@/db/instrument/repository";
import { findSharedMemberProfiles, findSharedProfiles } from "@/db/instrument/leader-repository";
import { prisma } from "@/db/prisma";
import { ensureInstrumentAdviceForAttempt } from "./advice";
import { getActorContext } from "../auth/actor";
import { getActiveConsent } from "../consent/service";

/**
 * Сервис психологических тестов: каталог, прохождение, результат и шаринг.
 *
 * Инварианты:
 * - без активного согласия тесты недоступны;
 * - leaderOnly-методики проходит только руководитель;
 * - баллы считаются на сервере по ключам методики;
 * - результат по умолчанию виден только автору.
 */

export type InstrumentErrorCode =
  | "NO_CONSENT"
  | "NOT_FOUND"
  | "LEADER_ONLY"
  | "FORBIDDEN"
  | "NOT_APPLICABLE"
  | "NOT_IN_PROGRESS"
  | "INCOMPLETE"
  | "INVALID_ANSWER"
  | "NOT_SHAREABLE"
  | "NO_RESULT";

export type InstrumentResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: InstrumentErrorCode; message: string };

function fail<T>(code: InstrumentErrorCode, message: string): InstrumentResult<T> {
  return { ok: false, code, message };
}

const ERROR_MESSAGES: Record<InstrumentErrorCode, string> = {
  NO_CONSENT: "Без согласия тесты недоступны. Дай согласие в профиле.",
  NOT_FOUND: "Тест не найден.",
  LEADER_ONLY: "Этот тест доступен только руководителю.",
  FORBIDDEN: "Нет доступа к этой попытке.",
  NOT_APPLICABLE: "Открыть профиль руководителю может только сотрудник.",
  NOT_IN_PROGRESS: "Тест уже завершён.",
  INCOMPLETE: "Ответь на все вопросы, прежде чем завершать.",
  INVALID_ANSWER: "Недопустимый ответ.",
  NOT_SHAREABLE: "Этот результат нельзя открыть руководителю.",
  NO_RESULT: "Сначала пройди тест.",
};

function error<T>(code: InstrumentErrorCode): InstrumentResult<T> {
  return fail(code, ERROR_MESSAGES[code]);
}

function toBands(interpretations: readonly InstrumentInterpretationRecord[]): InstrumentBand[] {
  return interpretations.map((item) => ({
    axis: item.axis,
    minScore: item.minScore,
    maxScore: item.maxScore,
    label: item.label,
    text: item.text,
  }));
}

async function requireConsent<T>(userId: string): Promise<InstrumentResult<T> | null> {
  const consent = await getActiveConsent(userId);

  return consent ? null : error<T>("NO_CONSENT");
}

/**
 * Шаринг доступен только сотруднику (`Membership.role === MEMBER`).
 * Руководитель не открывает профиль «руководителю» — это не имеет смысла.
 */
async function requireMemberActor<T>(userId: string): Promise<InstrumentResult<T> | null> {
  const actor = await getActorContext(userId);

  return !actor || actor.role !== "MEMBER" ? error<T>("NOT_APPLICABLE") : null;
}

/** Каталог активных методик с состоянием текущего пользователя. */
export async function getInstrumentCatalog(
  userId: string,
): Promise<InstrumentResult<InstrumentCatalogItem[]>> {
  const denied = await requireConsent<InstrumentCatalogItem[]>(userId);
  if (denied) return denied;

  // Каталог зависит от роли: сотрудник не видит leaderOnly-методики.
  const actor = await getActorContext(userId);
  const role = actor?.role === "LEADER" ? "LEADER" : "MEMBER";
  const allowedKeys = new Set(instrumentsForRole(role).map((instrument) => instrument.key));

  const [instruments, attempts, shares] = await Promise.all([
    findActiveInstruments(),
    findAttemptsForUser(userId),
    findSharesForUser(userId),
  ]);

  const shareByInstrument = new Map(shares.map((share) => [share.instrumentId, share.sharedWithLeader]));

  const items = instruments
    .filter((instrument) => allowedKeys.has(instrument.key))
    .map((instrument) => {
      const attempt = attempts.find((item) => item.instrumentId === instrument.id) ?? null;
      const descriptor = findInstrument(instrument.key);

      return {
        key: instrument.key,
        title: instrument.title,
        description: instrument.description,
        estimatedMinutes: instrument.estimatedMinutes,
        visibility: instrument.visibility,
        leaderOnly: instrument.leaderOnly,
        recurring: instrument.recurring,
        recurringMonths: descriptor?.recurringMonths ?? null,
        axisCount: descriptor?.axes.length ?? 0,
        status: attempt?.status ?? "NOT_STARTED",
        attemptId: attempt?.id ?? null,
        sharedWithLeader: shareByInstrument.get(instrument.id) ?? false,
      } satisfies InstrumentCatalogItem;
    });

  return { ok: true, data: items };
}

/** Состояние прохождения: находит или создаёт попытку. */
export async function getInstrumentAttemptState(
  userId: string,
  instrumentKey: string,
): Promise<InstrumentResult<InstrumentAttemptState>> {
  const denied = await requireConsent<InstrumentAttemptState>(userId);
  if (denied) return denied;

  const instrument = await findInstrumentByKey(instrumentKey);
  const descriptor = findInstrument(instrumentKey);

  if (!instrument || !descriptor) return error("NOT_FOUND");

  const actor = await getActorContext(userId);

  if (instrument.leaderOnly && actor?.role !== "LEADER") {
    return error("LEADER_ONLY");
  }

  let attempt = await findActiveAttempt(userId, instrument.id);

  if (!attempt) {
    const created = await createAttempt(userId, instrument.id);
    attempt = await findAttemptById(created.id);
  }

  if (!attempt) return error("NOT_FOUND");

  const [questions, answers] = await Promise.all([
    findInstrumentQuestions(instrument.id),
    findAnswersForAttempt(attempt.id),
  ]);

  const answered = new Set(answers.map((answer) => answer.questionId));

  return {
    ok: true,
    data: {
      attemptId: attempt.id,
      instrumentKey,
      title: instrument.title,
      status: attempt.status,
      leaderOnly: instrument.leaderOnly,
      questions: questions.map((question) => ({
        id: question.id,
        text: question.text,
        axis: question.axis,
      })),
      answers: answers.map((answer) => ({ questionId: answer.questionId, value: answer.value })),
      currentIndex: nextQuestionIndex(
        questions.map((question) => question.id),
        answered,
      ),
      progress: buildProgress(questions.length, answers.length),
    },
  };
}

/** Автосохранение ответа. Ответ должен относиться к попытке пользователя. */
export async function saveInstrumentAnswer(
  userId: string,
  input: { attemptId: string; questionId: string; value: number },
): Promise<InstrumentResult<{ saved: true }>> {
  const denied = await requireConsent<{ saved: true }>(userId);
  if (denied) return denied;

  const attempt = await findAttemptById(input.attemptId);

  if (!attempt || attempt.userId !== userId) return error("FORBIDDEN");
  if (attempt.status !== "IN_PROGRESS") return error("NOT_IN_PROGRESS");

  const instrument = await findInstrumentById(attempt.instrumentId);

  if (!instrument) return error("NOT_FOUND");

  const descriptor = findInstrument(instrument.key);
  const questions = await findInstrumentQuestions(instrument.id);
  const question = questions.find((item) => item.id === input.questionId);

  if (!question || !descriptor) return error("INVALID_ANSWER");

  const { min, max } = descriptor.scale;

  if (!Number.isInteger(input.value) || input.value < min || input.value > max) {
    return error("INVALID_ANSWER");
  }

  await upsertAnswer(input.attemptId, input.questionId, input.value);

  return { ok: true, data: { saved: true } };
}

/** Завершение попытки: считает баллы на сервере и сохраняет их в транзакции. */
export async function completeInstrumentAttempt(
  userId: string,
  attemptId: string,
): Promise<InstrumentResult<{ attemptId: string }>> {
  const denied = await requireConsent<{ attemptId: string }>(userId);
  if (denied) return denied;

  const attempt = await findAttemptById(attemptId);

  if (!attempt || attempt.userId !== userId) return error("FORBIDDEN");
  if (attempt.status !== "IN_PROGRESS") return error("NOT_IN_PROGRESS");

  const instrument = await findInstrumentById(attempt.instrumentId);

  if (!instrument) return error("NOT_FOUND");

  const descriptor = findInstrument(instrument.key);

  if (!descriptor) return error("NOT_FOUND");

  const [questions, answers, interpretations] = await Promise.all([
    findInstrumentQuestions(instrument.id),
    findAnswersForAttempt(attempt.id),
    findInstrumentInterpretations(instrument.id, instrument.version),
  ]);

  if (answers.length < questions.length) return error("INCOMPLETE");

  const answerMap = new Map(answers.map((answer) => [answer.questionId, answer.value]));

  const scores = scoreInstrument({
    axes: descriptor.axes.map((axis) => axis.key),
    scoring: descriptor.scoring,
    scale: descriptor.scale,
    questions: questions.map((question) => ({
      id: question.id,
      axis: question.axis,
      reverseScored: question.reverseScored,
    })),
    answers: answerMap,
    bands: toBands(interpretations),
  });

  const totalSeconds = Math.max(0, Math.round((Date.now() - attempt.startedAt.getTime()) / 1000));

  await prisma.$transaction((tx) =>
    completeAttempt(
      attempt.id,
      scores.map((score) => ({
        axis: score.axis,
        rawScore: score.rawScore,
        normalized: score.normalized,
        band: score.band?.label ?? null,
      })),
      totalSeconds,
      tx,
    ),
  );

  return { ok: true, data: { attemptId: attempt.id } };
}

/** Результат последней завершённой попытки: оси, интерпретации, шаринг. */
export async function getInstrumentResult(
  userId: string,
  instrumentKey: string,
): Promise<InstrumentResult<InstrumentResultView>> {
  const denied = await requireConsent<InstrumentResultView>(userId);
  if (denied) return denied;

  const instrument = await findInstrumentByKey(instrumentKey);

  if (!instrument) return error("NOT_FOUND");

  const descriptor = findInstrument(instrumentKey);

  if (!descriptor) return error("NOT_FOUND");

  const attempt = await findLatestCompletedAttempt(userId, instrument.id);

  if (!attempt) return error("NO_RESULT");

  const actor = await getActorContext(userId);

  const [scoreRecords, interpretations, share] = await Promise.all([
    findScoresForAttempt(attempt.id),
    findInstrumentInterpretations(instrument.id, instrument.version),
    findShare(userId, instrument.id),
  ]);

  const bands = toBands(interpretations);

  const axisScores: AxisScore[] = scoreRecords.map((score) => ({
    axis: score.axis,
    rawScore: score.rawScore,
    normalized: score.normalized,
    band: bands.find(
      (band) =>
        band.axis === score.axis &&
        score.normalized >= band.minScore &&
        score.normalized <= band.maxScore,
    ) ?? null,
    answeredCount: 0,
  }));

  const axisResults = buildAxisResults(axisScores, descriptor.axes, NEEDS_PSYCHOLOGIST_REVIEW);

  // Ленивая до-генерация карьерных советов; сбой модели не ломает результат.
  let adviceRecords: Awaited<ReturnType<typeof ensureInstrumentAdviceForAttempt>> = [];
  try {
    adviceRecords = await ensureInstrumentAdviceForAttempt(attempt.id);
  } catch {
    adviceRecords = [];
  }

  const labelByAxis = new Map(descriptor.axes.map((axis) => [axis.key, axis.label]));
  const advice = adviceRecords.map((item) => ({
    axis: item.axis,
    axisLabel: labelByAxis.get(item.axis) ?? item.axis,
    text: item.text,
  }));

  return {
    ok: true,
    data: {
      attemptId: attempt.id,
      instrumentKey,
      title: instrument.title,
      completedAt: attempt.completedAt?.toISOString() ?? null,
      axes: axisResults,
      advice,
      shareable: isShareable(instrument.visibility) && actor?.role === "MEMBER",
      sharedWithLeader: share?.sharedWithLeader ?? false,
    },
  };
}

/** Переключатель «показать руководителю». Только для SELF_OR_SHARED. */
export async function setInstrumentShare(
  userId: string,
  instrumentKey: string,
  sharedWithLeader: boolean,
): Promise<InstrumentResult<{ sharedWithLeader: boolean }>> {
  const denied = await requireConsent<{ sharedWithLeader: boolean }>(userId);
  if (denied) return denied;

  const guard = await requireMemberActor<{ sharedWithLeader: boolean }>(userId);
  if (guard) return guard;

  const instrument = await findInstrumentByKey(instrumentKey);

  if (!instrument) return error("NOT_FOUND");
  if (!isShareable(instrument.visibility)) return error("NOT_SHAREABLE");

  const attempt = await findLatestCompletedAttempt(userId, instrument.id);

  if (!attempt) return error("NO_RESULT");

  await upsertShare(userId, instrument.id, sharedWithLeader);

  return { ok: true, data: { sharedWithLeader } };
}

/**
 * Карта ролей команды для руководителя. Только открытые профили (Big Five),
 * только псевдонимы, агрегат при 2+ открытых профилях. Без join к `User`.
 */
export async function getLeaderRoleMap(
  leaderId: string,
): Promise<InstrumentResult<TeamRoleMapView>> {
  const denied = await requireConsent<TeamRoleMapView>(leaderId);
  if (denied) return denied;

  const actor = await getActorContext(leaderId);

  if (!actor || !actor.teamId || !can(actor, "view:team_roles", { teamId: actor.teamId })) {
    return error("FORBIDDEN");
  }

  const descriptor = findInstrument("big-five-ipip");
  const profiles = await findSharedProfiles(actor.teamId, "BIG_FIVE");

  const view = buildTeamRoleMap({
    profiles,
    axes: descriptor?.axes ?? [],
    minRespondents: DEFAULT_SCORING_CONFIG.minRespondents,
  });

  return { ok: true, data: view };
}

/**
 * Психологический профиль команды: агрегат по открытым профилям Big Five.
 * Только при 2+ открытых профилях, только средние по осям, без имён.
 */
export async function getLeaderTeamProfile(
  leaderId: string,
): Promise<InstrumentResult<TeamProfileView>> {
  const denied = await requireConsent<TeamProfileView>(leaderId);
  if (denied) return denied;

  const actor = await getActorContext(leaderId);

  if (!actor || !actor.teamId || !can(actor, "view:team_roles", { teamId: actor.teamId })) {
    return error("FORBIDDEN");
  }

  const descriptor = findInstrument("big-five-ipip");
  const profiles = await findSharedProfiles(actor.teamId, "BIG_FIVE");

  const view = buildTeamProfileView({
    profiles,
    axes: descriptor?.axes ?? [],
    minRespondents: DEFAULT_SCORING_CONFIG.minRespondents,
  });

  return { ok: true, data: view };
}

/**
 * Опросник командных ролей: агрегат по Белбину по открытым профилям команды.
 * Только при 2+, под псевдонимами, без join к `User`.
 */
export async function getLeaderTeamRoles(
  leaderId: string,
): Promise<InstrumentResult<TeamRoleMapView>> {
  const denied = await requireConsent<TeamRoleMapView>(leaderId);
  if (denied) return denied;

  const actor = await getActorContext(leaderId);

  if (!actor || !actor.teamId || !can(actor, "view:team_roles", { teamId: actor.teamId })) {
    return error("FORBIDDEN");
  }

  const descriptor = findInstrument("team-roles");
  const profiles = await findSharedProfiles(actor.teamId, "TEAM_ROLES");

  const view = buildTeamRoleMap({
    profiles,
    axes: descriptor?.axes ?? [],
    minRespondents: DEFAULT_SCORING_CONFIG.minRespondents,
  });

  return { ok: true, data: view };
}

/**
 * Состояние «открытости аккаунта». `total` — только методики с завершённой
 * попыткой, которые реально можно открыть. Если таких нет, `hasCompleted` =
 * false, и UI показывает подсказку «пройди тесты».
 */
export interface AccountSharingState {
  total: number;
  shared: number;
  allShared: boolean;
  anyShared: boolean;
  hasCompleted: boolean;
}

/** Текущее состояние bulk-переключателя «открыть профиль руководителю». */
export async function getAccountSharing(
  userId: string,
): Promise<InstrumentResult<AccountSharingState>> {
  const denied = await requireConsent<AccountSharingState>(userId);
  if (denied) return denied;

  const [instrumentIds, shares] = await Promise.all([
    findShareableInstrumentIdsWithCompletedAttempts(userId),
    findSharesForUser(userId),
  ]);

  const sharedIds = new Set(
    shares.filter((share) => share.sharedWithLeader).map((share) => share.instrumentId),
  );
  const shared = instrumentIds.filter((id) => sharedIds.has(id)).length;

  return {
    ok: true,
    data: {
      total: instrumentIds.length,
      shared,
      allShared: instrumentIds.length > 0 && shared === instrumentIds.length,
      anyShared: shared > 0,
      hasCompleted: instrumentIds.length > 0,
    },
  };
}

/**
 * Bulk-операция «открыть/закрыть профиль руководителю». Открываем только
 * методики с завершённой попыткой: незавершённый тест ничего не добавит в
 * открытый профиль. Доступно только сотруднику.
 */
export async function setAccountSharing(
  userId: string,
  sharedWithLeader: boolean,
): Promise<InstrumentResult<AccountSharingState>> {
  const denied = await requireConsent<AccountSharingState>(userId);
  if (denied) return denied;

  const guard = await requireMemberActor<AccountSharingState>(userId);
  if (guard) return guard;

  const instrumentIds = await findShareableInstrumentIdsWithCompletedAttempts(userId);

  await setSharesForInstruments(userId, instrumentIds, sharedWithLeader);

  return getAccountSharing(userId);
}

/**
 * Открытые профили участников команды для руководителя. Без порога: это
 * добровольно открытые профили. Только псевдонимы, оси, баллы и интерпретации,
 * без `userId`/`email`/`membershipId`. Доступ — только руководителю своей команды.
 */
export async function getLeaderSharedProfiles(
  leaderId: string,
): Promise<InstrumentResult<SharedMemberProfileView[]>> {
  const denied = await requireConsent<SharedMemberProfileView[]>(leaderId);
  if (denied) return denied;

  const actor = await getActorContext(leaderId);

  if (!actor || !actor.teamId || !can(actor, "view:team_roles", { teamId: actor.teamId })) {
    return error("FORBIDDEN");
  }

  const records = await findSharedMemberProfiles(actor.teamId);

  const axesByInstrumentKey = new Map(
    records.flatMap((record) =>
      record.instruments.map((instrument) => {
        const descriptor = findInstrument(instrument.key);

        return [instrument.key, descriptor?.axes ?? []] as const;
      }),
    ),
  );

  const view = buildSharedMemberProfilesView({ profiles: records, axesByInstrumentKey });

  return { ok: true, data: view };
}
