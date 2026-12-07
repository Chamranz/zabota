import type { PrismaClient } from "@prisma/client";
import { INSTRUMENT_CONTENT } from "@/content/instruments";
import { findInstrument } from "@/core/instruments/catalog";

export interface InstrumentSeedResult {
  instruments: number;
  questions: number;
  interpretations: number;
}

/**
 * Идемпотентное наполнение каталога методик из контента. Используется и в
 * `prisma/seed.ts`, и в интеграционных тестах, чтобы каталог всегда совпадал
 * с кодом. Интерпретации пересоздаются целиком: уникального ключа у них нет.
 */
export async function seedInstruments(prisma: PrismaClient): Promise<InstrumentSeedResult> {
  const result: InstrumentSeedResult = { instruments: 0, questions: 0, interpretations: 0 };

  for (const content of INSTRUMENT_CONTENT) {
    const descriptor = findInstrument(content.key);

    if (!descriptor) continue;

    const data = {
      kind: descriptor.kind,
      title: descriptor.title,
      description: descriptor.description,
      version: content.version,
      estimatedMinutes: descriptor.estimatedMinutes,
      visibility: descriptor.visibility,
      leaderOnly: descriptor.leaderOnly ?? false,
      recurring: descriptor.recurring ?? false,
      isActive: true,
    };

    const instrument = await prisma.instrument.upsert({
      where: { key: content.key },
      update: data,
      create: { key: content.key, ...data },
    });

    result.instruments += 1;

    for (const [index, question] of content.questions.entries()) {
      await prisma.instrumentQuestion.upsert({
        where: {
          instrumentId_sortOrder: { instrumentId: instrument.id, sortOrder: index + 1 },
        },
        update: {
          axis: question.axis,
          text: question.text,
          reverseScored: question.reverseScored,
        },
        create: {
          instrumentId: instrument.id,
          axis: question.axis,
          sortOrder: index + 1,
          text: question.text,
          reverseScored: question.reverseScored,
        },
      });
      result.questions += 1;
    }

    await prisma.instrumentInterpretation.deleteMany({
      where: { instrumentId: instrument.id },
    });

    if (content.interpretations.length > 0) {
      await prisma.instrumentInterpretation.createMany({
        data: content.interpretations.map((band) => ({
          instrumentId: instrument.id,
          axis: band.axis,
          version: content.version,
          minScore: band.minScore,
          maxScore: band.maxScore,
          label: band.label,
          text: band.text,
        })),
      });
      result.interpretations += content.interpretations.length;
    }
  }

  return result;
}
