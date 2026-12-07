export interface SaveInstrumentAnswerActionResult {
  ok: boolean;
  error: string | null;
}

export interface CompleteInstrumentAttemptActionState {
  error: string | null;
}

export const initialCompleteInstrumentAttemptActionState: CompleteInstrumentAttemptActionState = {
  error: null,
};

export interface SetInstrumentShareActionState {
  ok: boolean;
  error: string | null;
}
