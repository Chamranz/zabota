import type { SurveyProgress } from "@/core/survey/progress";

export interface StartCycleActionState {
  error: string | null;
  success: string | null;
  cycleId: string | null;
}

export const initialStartCycleActionState: StartCycleActionState = {
  error: null,
  success: null,
  cycleId: null,
};

export interface AnswerActionResult {
  ok: boolean;
  error: string | null;
  progress: SurveyProgress | null;
}

export interface SubmitSurveyActionState {
  error: string | null;
}

export const initialSubmitSurveyActionState: SubmitSurveyActionState = {
  error: null,
};
