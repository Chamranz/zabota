import { Direction, SubmissionStatus, type Prisma } from "@prisma/client";
import { DEFAULT_SCORING_CONFIG } from "@/core/scoring/config";

const RATING_DIRECTIONS: readonly Direction[] = [
  Direction.TASKS,
  Direction.TEAM,
  Direction.LEADER,
];

/**
 * Пересчёт средних оценок руководителя по циклу.
 *
 * Учитываются только SUBMITTED и не-руководительские submission:
 * результат самого руководителя (isLeaderSelf) в рейтинг не входит.
 * При менее чем 2 ответивших по направлению строка удаляется — частичных
 * подсказок руководителю не показываем.
 */
export async function recomputeLeaderRatings(
  tx: Prisma.TransactionClient,
  cycleIds: readonly string[],
): Promise<void> {
  for (const cycleId of cycleIds) {
    const groups = await tx.score.groupBy({
      by: ["direction"],
      where: {
        submission: {
          cycleId,
          status: SubmissionStatus.SUBMITTED,
          isLeaderSelf: false,
          // Оценка считается по текущему составу: ушедший участник не учитывается.
          membership: { status: "ACTIVE" },
        },
      },
      _avg: { rawScore: true },
      _count: { _all: true },
    });

    const byDirection = new Map(groups.map((group) => [group.direction, group]));

    for (const direction of RATING_DIRECTIONS) {
      const group = byDirection.get(direction);
      const answersCount = group?._count._all ?? 0;
      const avgScore = group?._avg.rawScore ?? null;

      if (answersCount >= DEFAULT_SCORING_CONFIG.minRespondents && avgScore !== null) {
        await tx.leaderRating.upsert({
          where: { cycleId_direction: { cycleId, direction } },
          update: { avgScore, answersCount },
          create: { cycleId, direction, avgScore, answersCount },
        });
      } else {
        await tx.leaderRating.deleteMany({ where: { cycleId, direction } });
      }
    }
  }
}
