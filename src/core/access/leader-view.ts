import { DIRECTION_LABELS } from "@/content/result";
import { DEFAULT_SCORING_CONFIG, type ScoringConfig } from "../scoring/config";
import { personalColor, weakestDirection } from "../scoring/scoring";
import type { Direction, DirectionScore, TrafficColor } from "../scoring/types";

export interface LeaderMemberInput {
  aliasLabel: string;
  emoji?: string | null;
  scores: DirectionScore[];
  /** Результат руководителя не показывается в светофоре команды. */
  isLeaderSelf?: boolean;
}

/**
 * Whitelisted DTO для руководителя: только псевдоним и агрегированные значения.
 * Персональные данные сюда не попадают по построению.
 */
export interface LeaderMemberView {
  aliasLabel: string;
  emoji: string | null;
  color: TrafficColor | null;
  weakestDirection: Direction | null;
}

export type LeaderTeamView =
  | {
      status: "INSUFFICIENT_DATA";
      respondents: number;
      required: number;
      members: [];
    }
  | {
      status: "OK";
      respondents: number;
      members: LeaderMemberView[];
    };

/**
 * Светофор команды для руководителя.
 * При менее 4 участниках цвета не показываем и список не отдаём.
 */
export function buildLeaderTeamView(
  members: LeaderMemberInput[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): LeaderTeamView {
  const participants = members.filter((member) => !member.isLeaderSelf);

  if (participants.length < config.minRespondents) {
    return {
      status: "INSUFFICIENT_DATA",
      respondents: participants.length,
      required: config.minRespondents,
      members: [],
    };
  }

  return {
    status: "OK",
    respondents: participants.length,
    members: participants.map((member) => {
      const personal = personalColor(member.scores, config);

      return {
        aliasLabel: member.aliasLabel,
        emoji: member.emoji ?? null,
        color: personal?.color ?? null,
        weakestDirection: personal ? weakestDirection(personal.directions) : null,
      };
    }),
  };
}

export interface HelpSignalInput {
  aliasLabel: string;
  withName: boolean;
  name?: string | null;
}

export interface HelpSignalView {
  aliasLabel: string;
  /** Имя показывается только если сотрудник сам его открыл. */
  displayName: string | null;
}

export function buildHelpSignalView(signal: HelpSignalInput): HelpSignalView {
  return {
    aliasLabel: signal.aliasLabel,
    displayName: signal.withName ? (signal.name ?? null) : null,
  };
}

export type LeaderStepFeedback = "USEFUL" | "NOT_USEFUL" | null;

/** Шаг руководителю из БД для сборки DTO. Без ПДн. */
export interface LeaderStepInput {
  id: string;
  direction: Direction;
  sortOrder: number;
  text: string;
  doneAt: Date | null;
  feedback: LeaderStepFeedback;
}

/** Whitelisted DTO шага руководителю для кабинета (задача 13). */
export interface LeaderStepView {
  id: string;
  direction: Direction;
  directionLabel: string;
  sortOrder: number;
  text: string;
  doneAt: Date | null;
  feedback: LeaderStepFeedback;
}

/** DTO трёх шагов на неделю: только направление, текст и отметки, без ПДн. */
export function buildLeaderStepsView(steps: readonly LeaderStepInput[]): LeaderStepView[] {
  return steps.map((step) => ({
    id: step.id,
    direction: step.direction,
    directionLabel: DIRECTION_LABELS[step.direction],
    sortOrder: step.sortOrder,
    text: step.text,
    doneAt: step.doneAt,
    feedback: step.feedback,
  }));
}
