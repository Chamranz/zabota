export const DIRECTIONS = ["TASKS", "TEAM", "LEADER"] as const;

export type Direction = (typeof DIRECTIONS)[number];

export const TRAFFIC_COLORS = ["GREEN", "YELLOW", "RED"] as const;

export type TrafficColor = (typeof TRAFFIC_COLORS)[number];

/** Ответ на один вопрос пульс-анкеты. */
export interface AnswerInput {
  direction: Direction;
  value: number;
  reverseScored?: boolean;
}

/** Рассчитанный балл по одному направлению. */
export interface DirectionScore {
  direction: Direction;
  /** Средний балл по шкале 1–5 с учётом обратных вопросов. */
  rawScore: number;
  /** Приведённый балл 0–100 для отображения. */
  normalized: number;
  color: TrafficColor;
  answersCount: number;
}

/** Средние по направлению для команды. */
export interface TeamDirectionScore {
  direction: Direction;
  rawScore: number;
  color: TrafficColor;
  submissionsCount: number;
}

/** Оценки одного участника, участвующие в агрегате команды. */
export interface SubmissionScores {
  scores: DirectionScore[];
  /** Результат руководителя не входит в цвет команды. */
  isLeaderSelf: boolean;
}

export type TeamAggregate =
  | {
      status: "OK";
      respondents: number;
      teamColor: TrafficColor;
      teamRawScore: number;
      weakestDirection: Direction;
      directions: TeamDirectionScore[];
    }
  | {
      status: "INSUFFICIENT_DATA";
      respondents: number;
      required: number;
    };

/** Личный цвет сотрудника: только «Я и задачи» и «Я и команда». */
export interface PersonalColor {
  color: TrafficColor;
  rawScore: number;
  directions: DirectionScore[];
}
