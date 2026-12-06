import {
  buildLeaderStepsView,
  buildLeaderTeamView,
  type LeaderMemberInput,
  type LeaderStepInput,
} from "@/core/access/leader-view";
import { DEFAULT_SCORING_CONFIG, type ScoringConfig } from "@/core/scoring/config";
import { aggregateTeam, personalColor, weakestDirection } from "@/core/scoring/scoring";
import type { DirectionScore } from "@/core/scoring/types";
import type { CycleStatusValue } from "@/core/survey/types";
import type {
  LeaderDashboardView,
  LeaderOwnStateView,
  LeaderRatingView,
  LeaderTeamTraffic,
} from "./types";

function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export interface LeaderRatingInput {
  avgScore: number;
  answersCount: number;
}

export interface BuildLeaderDashboardInput {
  cycleId: string;
  cycleStatus: CycleStatusValue;
  windowEndsAt: Date;
  members: LeaderMemberInput[];
  leaderRating: LeaderRatingInput | null;
  steps: readonly LeaderStepInput[];
}

/** Средняя оценка руководителя: только среднее и число ответивших, без разбивки. */
export function buildLeaderRatingView(
  rating: LeaderRatingInput | null,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): LeaderRatingView {
  if (!rating || rating.answersCount < config.minRespondents) {
    return { status: "INSUFFICIENT_DATA", required: config.minRespondents };
  }

  return {
    status: "OK",
    avgScore: roundTo(rating.avgScore),
    answersCount: rating.answersCount,
  };
}

/** Своё состояние руководителя: личный цвет без блока «Я и руководитель». */
export function buildLeaderOwnStateView(
  scores: DirectionScore[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): LeaderOwnStateView | null {
  const personal = personalColor(scores, config);

  if (!personal) return null;

  return {
    color: personal.color,
    weakestDirection: weakestDirection(personal.directions),
  };
}

/**
 * DTO кабинета руководителя: светофор команды, alias-цвета при 4+,
 * средняя оценка руководителя и три шага. Без персональных данных.
 *
 * - цвет команды и alias-цвета считаются из баллов участников;
 * - результат руководителя не входит ни в цвет команды, ни в число ответивших;
 * - средняя оценка — только среднее по направлению «Я и руководитель».
 */
export function buildLeaderDashboardView(
  input: BuildLeaderDashboardInput,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): LeaderDashboardView {
  const teamView = buildLeaderTeamView(input.members, config);
  const aggregate = aggregateTeam(
    input.members.map((member) => ({
      scores: member.scores,
      isLeaderSelf: member.isLeaderSelf ?? false,
    })),
    config,
  );

  const traffic: LeaderTeamTraffic =
    teamView.status === "OK" && aggregate.status === "OK"
      ? {
          status: "OK",
          teamColor: aggregate.teamColor,
          teamRawScore: aggregate.teamRawScore,
          weakestDirection: aggregate.weakestDirection,
          respondents: teamView.respondents,
          members: teamView.members,
        }
      : {
          status: "INSUFFICIENT_DATA",
          respondents: teamView.respondents,
          required: config.minRespondents,
        };

  const leader = input.members.find((member) => member.isLeaderSelf);
  const ownState = leader ? buildLeaderOwnStateView(leader.scores, config) : null;

  return {
    cycleId: input.cycleId,
    cycleStatus: input.cycleStatus,
    windowEndsAt: input.windowEndsAt,
    traffic,
    leaderRating: buildLeaderRatingView(input.leaderRating, config),
    steps: buildLeaderStepsView(input.steps),
    ownState,
  };
}
