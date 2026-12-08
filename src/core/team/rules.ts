/**
 * Границы команды MVP: от 1 до 15 участников, включая руководителя.
 *
 * `TEAM_MIN_MEMBERS` — нижняя граница допустимого размера команды (валидация
 * размера). Для запуска первого опроса нужно `TEAM_READY_MIN_ACCEPTED`
 * принятых приглашений (осознанное решение: порог поднят с 1 до 2).
 * Агрегаты и цвета команды требуют порога `minRespondents` (сейчас 2).
 */
export const TEAM_MIN_MEMBERS = 1;
export const TEAM_MAX_MEMBERS = 15;

/** Минимум принятых приглашений для готовности команды к запуску опроса. */
export const TEAM_READY_MIN_ACCEPTED = 2;

/** Ссылка-приглашение живёт 14 дней. */
export const INVITE_TTL_DAYS = 14;

export interface TeamReadiness {
  /** Принявшие приглашение сотрудники без руководителя. */
  accepted: number;
  required: number;
  remaining: number;
  ready: boolean;
}

/**
 * Первый цикл стартует после `TEAM_READY_MIN_ACCEPTED` принятых приглашений.
 * Руководитель не считается принявшим приглашение.
 */
export function teamReadiness(
  accepted: number,
  required: number = TEAM_READY_MIN_ACCEPTED,
): TeamReadiness {
  const safeAccepted = Math.max(0, Math.trunc(accepted));

  return {
    accepted: safeAccepted,
    required,
    remaining: Math.max(0, required - safeAccepted),
    ready: safeAccepted >= required,
  };
}

/** В команде не может быть больше 15 активных участников, включая руководителя. */
export function canAcceptMember(activeMembers: number): boolean {
  return activeMembers < TEAM_MAX_MEMBERS;
}

export function isValidTeamSize(activeMembers: number): boolean {
  return activeMembers >= TEAM_MIN_MEMBERS && activeMembers <= TEAM_MAX_MEMBERS;
}
