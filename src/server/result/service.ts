import { HELP_CONTACTS } from "@/content/help";
import { buildPersonalResultView, toDirectionScores } from "@/core/result/result";
import type { PersonalResult, RecommendationInput } from "@/core/result/types";
import { DIRECTIONS } from "@/core/scoring/types";
import {
  findActivePractices,
  findInterpretations,
  findLatestSubmittedResult,
} from "@/db/result/repository";
import { ensureRecommendationsForSubmission } from "@/server/llm/service";
import { getActorContext } from "../auth/actor";

const LEADER_DIRECTIONS = ["TASKS", "TEAM"] as const;

/**
 * Советы LLM по анкете: идемпотентная генерация, если их ещё нет.
 * Любой сбой генерации не должен ломать экран — тогда покажем советы из практик.
 */
async function loadRecommendations(submissionId: string): Promise<RecommendationInput[]> {
  try {
    const ensured = await ensureRecommendationsForSubmission(submissionId);

    return ensured.recommendations.map((item) => ({
      id: item.id,
      direction: item.direction,
      text: item.text,
      feedback: item.feedback,
    }));
  } catch {
    return [];
  }
}

/**
 * Личный результат сотрудника или руководителя.
 *
 * - читает только свою последнюю отправленную анкету;
 * - личный цвет считает personalColor, то есть без блока «Я и руководитель»;
 * - у руководителя в ответе только «Я и задачи» и «Я и команда»;
 * - советы LLM дополняют практики; при их отсутствии показываем практики;
 * - баллы, ответы и персональные данные в логи не пишутся.
 */
export async function getPersonalResult(userId: string): Promise<PersonalResult> {
  const actor = await getActorContext(userId);

  if (!actor?.membershipId) {
    return { status: "NO_RESULT" };
  }

  const record = await findLatestSubmittedResult(actor.membershipId);

  if (!record) {
    return { status: "NO_RESULT" };
  }

  const directions = record.isLeaderSelf ? LEADER_DIRECTIONS : DIRECTIONS;

  const [interpretations, practices] = await Promise.all([
    findInterpretations(directions),
    findActivePractices(directions),
  ]);

  const recommendations = await loadRecommendations(record.id);

  const view = buildPersonalResultView({
    scores: toDirectionScores(record.scores),
    isLeaderSelf: record.isLeaderSelf,
    submittedAt: record.submittedAt,
    cycleStartsAt: record.cycleStartsAt,
    interpretations,
    practices,
    recommendations,
    helpContacts: HELP_CONTACTS,
  });

  if (!view) {
    return { status: "NO_RESULT" };
  }

  return { status: "RESULT", view };
}
