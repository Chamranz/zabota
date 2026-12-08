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

/** Результат bulk-переключателя «открыть профиль руководителю». */
export interface SetAccountSharingActionState {
  ok: boolean;
  error: string | null;
  /** Сколько методик сейчас открыто из доступных. */
  shared?: number;
  total?: number;
  /** Есть ли завершённые методики, которые вообще можно открыть. */
  hasCompleted?: boolean;
}
