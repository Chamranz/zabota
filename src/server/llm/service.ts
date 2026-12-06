import type { Feedback } from "@prisma/client";
import { buildFallbackAdvice } from "@/core/llm/fallback";
import { hasEnoughAdvice, sanitizeEmployeeAdvice } from "@/core/llm/filter";
import {
  buildEmployeeAdviceRequest,
  sortDirectionsWeakestFirst,
  type LlmScoreSource,
} from "@/core/llm/request";
import { parseEmployeeAdvice } from "@/core/llm/schema";
import {
  PROMPT_VERSION,
  type LlmAdvice,
  type LlmProvider,
} from "@/core/llm/types";
import { colorForScore } from "@/core/scoring/scoring";
import { DIRECTIONS, type Direction } from "@/core/scoring/types";
import {
  createLlmLog,
  createRecommendations,
  deleteExpiredLlmLogs,
  findRecommendationsForSubmission,
  findSubmissionForLlm,
  LLM_LOG_TTL_DAYS,
  setRecommendationFeedback,
  type NewRecommendation,
  type RecommendationRecord,
} from "@/db/recommendation/repository";
import { findActivePractices } from "@/db/result/repository";
import { getActorContext } from "../auth/actor";
import { hashRequest } from "./hash";
import { createLlmProvider } from "./provider";

const LEADER_DIRECTIONS: readonly Direction[] = ["TASKS", "TEAM"];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Провайдер из инъекции (тесты) или из env. null — генерация недоступна, только фолбэк. */
function resolveProvider(injected: LlmProvider | null | undefined): LlmProvider | null {
  if (injected !== undefined) return injected;

  try {
    return createLlmProvider();
  } catch {
    return null;
  }
}

export interface EnsureRecommendationsResult {
  status: "CREATED" | "EXISTS" | "NOT_FOUND";
  recommendations: RecommendationRecord[];
  fallback: boolean;
}

/**
 * Идемпотентная генерация советов сотруднику по отправленной анкете.
 *
 * - запрос собирается только из whitelisted полей: баллы, цвета, id практик;
 * - ответ модели проходит zod-схему и пост-фильтр запретов;
 * - при ошибке, таймауте или невалидном JSON пользователь видит фолбэк из практик;
 * - результат и обезличенный журнал пишутся в БД; в журнале нет идентификаторов.
 */
export async function ensureRecommendationsForSubmission(
  submissionId: string,
  options: { provider?: LlmProvider | null; now?: Date } = {},
): Promise<EnsureRecommendationsResult> {
  const existing = await findRecommendationsForSubmission(submissionId);

  if (existing.length > 0) {
    return { status: "EXISTS", recommendations: existing, fallback: false };
  }

  const submission = await findSubmissionForLlm(submissionId);

  if (!submission || submission.status !== "SUBMITTED" || submission.scores.length === 0) {
    return { status: "NOT_FOUND", recommendations: [], fallback: false };
  }

  const now = options.now ?? new Date();
  await deleteExpiredLlmLogs(new Date(now.getTime() - LLM_LOG_TTL_DAYS * MS_PER_DAY));

  const visibleDirections = submission.isLeaderSelf ? LEADER_DIRECTIONS : DIRECTIONS;
  const scores: LlmScoreSource[] = submission.scores
    .filter((score) => visibleDirections.includes(score.direction))
    .map((score) => ({
      direction: score.direction,
      rawScore: score.rawScore,
      color: score.color,
    }));

  const practices = await findActivePractices(visibleDirections);
  const meanRaw = scores.reduce((sum, item) => sum + item.rawScore, 0) / scores.length;

  const request = buildEmployeeAdviceRequest({
    personalColor: colorForScore(meanRaw),
    scores,
    practices,
  });

  const orderedDirections = sortDirectionsWeakestFirst(scores).map((item) => item.direction);
  const fallbackAdvice = buildFallbackAdvice(practices, orderedDirections, 3);

  const provider = resolveProvider(options.provider);
  const requestHash = hashRequest(request);

  let advice: LlmAdvice[] | null = null;
  let model = "fallback";

  if (provider) {
    try {
      const raw = await provider.generateEmployeeAdvice(request);
      const parsed = parseEmployeeAdvice(raw);
      const clean = parsed
        ? sanitizeEmployeeAdvice(parsed, visibleDirections, request.practiceIds)
        : [];

      if (hasEnoughAdvice(clean)) {
        advice = clean;
        model = provider.name;
      }

      await createLlmLog({
        requestHash,
        promptVersion: PROMPT_VERSION,
        response: {
          provider: provider.name,
          ok: Boolean(advice),
          advice: clean.map((item) => ({
            direction: item.direction,
            practiceId: item.practiceId,
            text: item.text,
          })),
        },
      });
    } catch {
      // Сбой провайдера не должен доходить до пользователя: уходим в фолбэк.
      await createLlmLog({
        requestHash,
        promptVersion: PROMPT_VERSION,
        response: { provider: provider.name, ok: false, error: "provider_failed" },
      });
    }
  }

  if (!advice) {
    advice = fallbackAdvice;
    model = "fallback";
  }

  const items: NewRecommendation[] = advice.map((item) => ({
    direction: item.direction,
    practiceId: item.practiceId ?? null,
    text: item.text,
    model,
    promptVersion: PROMPT_VERSION,
  }));

  await createRecommendations(submissionId, items);

  const saved = await findRecommendationsForSubmission(submissionId);

  return { status: "CREATED", recommendations: saved, fallback: model === "fallback" };
}

/** Оценка «Полезно / Не очень». Пишется только в свою рекомендацию. */
export async function setAdviceFeedback(
  userId: string,
  input: { recommendationId: string; feedback: Feedback },
): Promise<{ ok: boolean }> {
  const actor = await getActorContext(userId);

  if (!actor?.membershipId) {
    return { ok: false };
  }

  const updated = await setRecommendationFeedback({
    recommendationId: input.recommendationId,
    membershipId: actor.membershipId,
    feedback: input.feedback,
  });

  return { ok: updated };
}
