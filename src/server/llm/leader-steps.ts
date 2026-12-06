import { buildFallbackLeaderSteps } from "@/core/llm/fallback";
import { sanitizeLeaderSteps } from "@/core/llm/filter";
import {
  buildLeaderStepsRequest,
  sortDirectionsWeakestFirst,
  type LlmScoreSource,
} from "@/core/llm/request";
import { parseLeaderSteps } from "@/core/llm/schema";
import {
  LEADER_STEPS_COUNT,
  PROMPT_VERSION,
  type LlmLeaderStep,
  type LlmProvider,
} from "@/core/llm/types";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";
import { colorForScore } from "@/core/scoring/scoring";
import { DIRECTIONS } from "@/core/scoring/types";
import {
  createLeaderSteps,
  findLeaderStepsForCycle,
  type LeaderStepRecord,
} from "@/db/leader-step/repository";
import { prisma } from "@/db/prisma";
import {
  createLlmLog,
  deleteExpiredLlmLogs,
  LLM_LOG_TTL_DAYS,
} from "@/db/recommendation/repository";
import { findActivePractices } from "@/db/result/repository";
import { hashRequest } from "./hash";
import { createLlmProvider } from "./provider";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface EnsureLeaderStepsResult {
  status: "CREATED" | "EXISTS" | "INSUFFICIENT" | "NOT_FOUND";
  steps: LeaderStepRecord[];
  fallback: boolean;
}

/** Провайдер из инъекции (тесты) или из env. null — только фолбэк. */
function resolveProvider(injected: LlmProvider | null | undefined): LlmProvider | null {
  if (injected !== undefined) return injected;

  try {
    return createLlmProvider();
  } catch {
    return null;
  }
}

/**
 * Идемпотентная генерация трёх шагов руководителю на неделю (ФТ-14).
 *
 * - только при 4+ ответивших: берём агрегат `LeaderRating` (без руководителя);
 * - цвет команды и слабое направление считаем из средних по направлениям;
 * - в LLM уходят только цвет, баллы и id практик — без ПДн и псевдонимов;
 * - при сбое, таймауте или невалидном JSON — фолбэк из практик;
 * - шаги хранятся по циклу и не привязаны к конкретному человеку.
 */
export async function ensureLeaderStepsForCycle(
  cycleId: string,
  options: { provider?: LlmProvider | null; now?: Date } = {},
): Promise<EnsureLeaderStepsResult> {
  const existing = await findLeaderStepsForCycle(cycleId);

  if (existing.length > 0) {
    return { status: "EXISTS", steps: existing, fallback: false };
  }

  const cycle = await prisma.surveyCycle.findUnique({
    where: { id: cycleId },
    select: { id: true },
  });

  if (!cycle) {
    return { status: "NOT_FOUND", steps: [], fallback: false };
  }

  const ratings = await prisma.leaderRating.findMany({
    where: { cycleId },
    select: { direction: true, avgScore: true, answersCount: true },
  });

  const respondents = ratings.reduce((max, item) => Math.max(max, item.answersCount), 0);

  if (ratings.length === 0 || respondents < DEFAULT_SCORING_CONFIG.minRespondents) {
    return { status: "INSUFFICIENT", steps: [], fallback: false };
  }

  const now = options.now ?? new Date();
  await deleteExpiredLlmLogs(new Date(now.getTime() - LLM_LOG_TTL_DAYS * MS_PER_DAY));

  const scores: LlmScoreSource[] = ratings.map((item) => ({
    direction: item.direction,
    rawScore: item.avgScore,
    color: colorForScore(item.avgScore),
  }));

  const ordered = sortDirectionsWeakestFirst(scores);
  const weakestDirection = ordered[0]?.direction ?? "TASKS";
  const meanRaw = scores.reduce((sum, item) => sum + item.rawScore, 0) / scores.length;

  const practices = await findActivePractices(DIRECTIONS);
  const request = buildLeaderStepsRequest({
    teamColor: colorForScore(meanRaw),
    weakestDirection,
    scores,
    practices,
  });

  const fallbackSteps = buildFallbackLeaderSteps(
    practices,
    ordered.map((item) => item.direction),
    LEADER_STEPS_COUNT,
  );

  const provider = resolveProvider(options.provider);
  const requestHash = hashRequest(request);

  let steps: LlmLeaderStep[] | null = null;
  let model = "fallback";

  if (provider) {
    try {
      const raw = await provider.generateLeaderSteps(request);
      const parsed = parseLeaderSteps(raw);
      const clean = parsed ? sanitizeLeaderSteps(parsed, DIRECTIONS) : [];

      if (clean.length === LEADER_STEPS_COUNT) {
        steps = clean;
        model = provider.name;
      }

      await createLlmLog({
        requestHash,
        promptVersion: PROMPT_VERSION,
        response: {
          provider: provider.name,
          kind: "leader_steps",
          ok: Boolean(steps),
          steps: clean.map((item) => ({ direction: item.direction, text: item.text })),
        },
      });
    } catch {
      await createLlmLog({
        requestHash,
        promptVersion: PROMPT_VERSION,
        response: {
          provider: provider.name,
          kind: "leader_steps",
          ok: false,
          error: "provider_failed",
        },
      });
    }
  }

  if (!steps) {
    steps = fallbackSteps;
    model = "fallback";
  }

  await createLeaderSteps(
    cycleId,
    steps.map((item, index) => ({
      direction: item.direction,
      sortOrder: index + 1,
      text: item.text,
    })),
  );

  const saved = await findLeaderStepsForCycle(cycleId);

  return { status: "CREATED", steps: saved, fallback: model === "fallback" };
}
