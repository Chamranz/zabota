import { CAREER_PRACTICES } from "@/content/instruments/advice";
import {
  buildFallbackInstrumentAdvice,
  buildInstrumentAdviceRequest,
  orderAxesStrongestFirst,
  parseInstrumentAdvice,
  sanitizeInstrumentAdvice,
  type CareerPracticeInput,
} from "@/core/llm/instrument";
import { INSTRUMENT_ADVICE_MIN, PROMPT_VERSION, type LlmProvider } from "@/core/llm/types";
import { findInstrument } from "@/core/instruments/catalog";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";
import { colorForScore } from "@/core/scoring/scoring";
import type { TrafficColor } from "@/core/scoring/types";
import { prisma } from "@/db/prisma";
import {
  createInstrumentRecommendations,
  findInstrumentRecommendations,
  type InstrumentRecommendationRecord,
} from "@/db/instrument/recommendation-repository";
import {
  findAttemptById,
  findInstrumentById,
  findScoresForAttempt,
} from "@/db/instrument/repository";
import { getActorContext } from "../auth/actor";
import { createLlmProvider } from "../llm/provider";

/**
 * Карьерные советы по профилю теста.
 *
 * Идемпотентно и лениво: советы генерируются при первом открытии результата и
 * сохраняются в `InstrumentRecommendation`. На вход модели — только коды осей,
 * баллы, бэнд и (если есть) цвет команды; фолбэк — из библиотеки практик.
 */

function resolveProvider(injected: LlmProvider | null | undefined): LlmProvider | null {
  if (injected !== undefined) return injected;

  try {
    return createLlmProvider();
  } catch {
    return null;
  }
}

/** Цвет команды по последнему циклу, если ответивших достаточно. Иначе null. */
async function resolveTeamColor(userId: string): Promise<TrafficColor | null> {
  const actor = await getActorContext(userId);

  if (!actor?.teamId) return null;

  const cycle = await prisma.surveyCycle.findFirst({
    where: { teamId: actor.teamId },
    orderBy: { startsAt: "desc" },
    select: { id: true },
  });

  if (!cycle) return null;

  const scores = await prisma.score.findMany({
    where: { submission: { cycleId: cycle.id, status: "SUBMITTED", isLeaderSelf: false } },
    select: { rawScore: true },
  });

  if (scores.length < DEFAULT_SCORING_CONFIG.minRespondents) return null;

  const mean = scores.reduce((sum, score) => sum + score.rawScore, 0) / scores.length;

  return colorForScore(mean);
}

export async function getInstrumentAdvice(
  attemptId: string,
): Promise<InstrumentRecommendationRecord[]> {
  return findInstrumentRecommendations(attemptId);
}

/**
 * Идемпотентная генерация карьерных советов по завершённой попытке.
 * Возвращает сохранённые советы; при сбое модели — фолбэк из практик.
 */
export async function ensureInstrumentAdviceForAttempt(
  attemptId: string,
  options: { provider?: LlmProvider | null } = {},
): Promise<InstrumentRecommendationRecord[]> {
  const existing = await findInstrumentRecommendations(attemptId);

  if (existing.length > 0) return existing;

  const attempt = await findAttemptById(attemptId);

  if (!attempt || attempt.status !== "COMPLETED") return [];

  const instrument = await findInstrumentById(attempt.instrumentId);

  if (!instrument) return [];

  const descriptor = findInstrument(instrument.key);
  const scores = await findScoresForAttempt(attemptId);

  if (!descriptor || scores.length === 0) return [];

  const axisInputs = scores.map((score) => ({
    axis: score.axis,
    normalized: score.normalized,
    band: score.band,
  }));

  const teamColor = await resolveTeamColor(attempt.userId);

  const request = buildInstrumentAdviceRequest({
    axes: axisInputs,
    teamColor,
    practices: CAREER_PRACTICES,
  });

  const orderedAxisKeys = orderAxesStrongestFirst(axisInputs).map((item) => item.axis);
  const fallback = buildFallbackInstrumentAdvice(CAREER_PRACTICES, orderedAxisKeys);

  const provider = resolveProvider(options.provider);

  let advice: { axis: string; practiceKey: string; text: string }[] | null = null;
  let model = "fallback";

  if (provider) {
    try {
      const raw = await provider.generateInstrumentAdvice(request);
      const parsed = parseInstrumentAdvice(raw);
      const clean = parsed
        ? sanitizeInstrumentAdvice(parsed, request.axes.map((item) => item.axis), request.practiceKeys)
        : [];

      if (clean.length >= INSTRUMENT_ADVICE_MIN) {
        advice = clean;
        model = provider.name;
      }
    } catch {
      // Сбой провайдера не должен доходить до пользователя: уходим в фолбэк.
    }
  }

  if (!advice) {
    advice = fallback;
    model = "fallback";
  }

  if (advice.length === 0) return [];

  await createInstrumentRecommendations(
    attemptId,
    advice.map((item) => ({
      axis: item.axis,
      practiceKey: item.practiceKey ?? null,
      text: item.text,
      model,
      promptVersion: PROMPT_VERSION,
    })),
  );

  return findInstrumentRecommendations(attemptId);
}

export type { CareerPracticeInput };
