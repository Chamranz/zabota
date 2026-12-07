import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/db/prisma";

/** Доступ к карьерным советам по попытке теста. Без ПДн: только ось и текст. */
export type InstrumentRecommendationDb = Pick<
  PrismaClient,
  "instrumentRecommendation"
>;

export interface InstrumentRecommendationRecord {
  id: string;
  axis: string;
  practiceKey: string | null;
  text: string;
  model: string;
  promptVersion: string;
}

const recommendationSelect = {
  id: true,
  axis: true,
  practiceKey: true,
  text: true,
  model: true,
  promptVersion: true,
} as const;

export async function findInstrumentRecommendations(
  attemptId: string,
  db: InstrumentRecommendationDb = prisma,
): Promise<InstrumentRecommendationRecord[]> {
  return db.instrumentRecommendation.findMany({
    where: { attemptId },
    orderBy: { createdAt: "asc" },
    select: recommendationSelect,
  });
}

export interface NewInstrumentRecommendation {
  axis: string;
  practiceKey: string | null;
  text: string;
  model: string;
  promptVersion: string;
}

export async function createInstrumentRecommendations(
  attemptId: string,
  items: readonly NewInstrumentRecommendation[],
  db: InstrumentRecommendationDb = prisma,
): Promise<void> {
  if (items.length === 0) return;

  await db.instrumentRecommendation.createMany({
    data: items.map((item) => ({
      attemptId,
      axis: item.axis,
      practiceKey: item.practiceKey,
      text: item.text,
      model: item.model,
      promptVersion: item.promptVersion,
    })),
  });
}
