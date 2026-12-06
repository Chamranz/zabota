import type { LeaderMemberView, LeaderStepView } from "@/core/access/leader-view";
import type { Direction, TrafficColor } from "@/core/scoring/types";
import type { CycleStatusValue } from "@/core/survey/types";

/** Светофор команды: при 4+ — цвет и alias-цвета, иначе только счётчики. */
export type LeaderTeamTraffic =
  | {
      status: "OK";
      teamColor: TrafficColor;
      teamRawScore: number;
      weakestDirection: Direction;
      respondents: number;
      members: LeaderMemberView[];
    }
  | {
      status: "INSUFFICIENT_DATA";
      respondents: number;
      required: number;
    };

/** Средняя оценка руководителя командой: только среднее, без разбивки. */
export type LeaderRatingView =
  | { status: "OK"; avgScore: number; answersCount: number }
  | { status: "INSUFFICIENT_DATA"; required: number };

/** Своё состояние руководителя: без блока «Я и руководитель». */
export interface LeaderOwnStateView {
  color: TrafficColor | null;
  weakestDirection: Direction | null;
}

/**
 * Whitelisted DTO кабинета руководителя.
 * Ни userId, ни email, ни membershipId, ни ответов здесь нет.
 */
export interface LeaderDashboardView {
  cycleId: string;
  cycleStatus: CycleStatusValue;
  windowEndsAt: Date;
  traffic: LeaderTeamTraffic;
  leaderRating: LeaderRatingView;
  steps: LeaderStepView[];
  ownState: LeaderOwnStateView | null;
}
