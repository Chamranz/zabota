import type { CycleStatusValue, SurveyFrequencyValue } from "./types";

/**
 * Окно пульс-опроса — 3 рабочих дня. Праздники в MVP не учитываются:
 * только суббота и воскресенье.
 */
export const SURVEY_WINDOW_WORKING_DAYS = 3;

/**
 * Москва живёт в UTC+3 без перехода на летнее время с 2014 года.
 * Фиксированный сдвиг делает расчёт окна детерминированным и не зависит
 * от часового пояса сервера и тестовой среды.
 */
export const MOSCOW_OFFSET_MINUTES = 180;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
const OFFSET_MS = MOSCOW_OFFSET_MINUTES * MS_PER_MINUTE;

/** Псевдо-UTC представление московского времени: UTC-геттеры дают местные значения. */
function toWallClock(date: Date): number {
  return date.getTime() + OFFSET_MS;
}

function fromWallClock(wallClockMs: number): Date {
  return new Date(wallClockMs - OFFSET_MS);
}

function startOfWallClockDay(wallClockMs: number): number {
  return Math.floor(wallClockMs / MS_PER_DAY) * MS_PER_DAY;
}

function weekday(wallClockMs: number): number {
  return new Date(wallClockMs).getUTCDay();
}

function isWeekendWallClock(wallClockMs: number): boolean {
  const day = weekday(wallClockMs);
  return day === 0 || day === 6;
}

export function isWorkingDay(date: Date): boolean {
  return !isWeekendWallClock(toWallClock(date));
}

/** Начало московских суток для переданного момента. */
export function startOfMoscowDay(date: Date): Date {
  return fromWallClock(startOfWallClockDay(toWallClock(date)));
}

/** Конец московских суток: 23:59:59.999. */
export function endOfMoscowDay(date: Date): Date {
  const end = startOfWallClockDay(toWallClock(date)) + MS_PER_DAY - 1;
  return fromWallClock(end);
}

/**
 * N-й рабочий день, начиная с текущего дня, если он рабочий.
 * Если старт приходится на выходные, первым считается ближайший понедельник.
 * Время суток сохраняется; для окна поверх результата вызывается endOfMoscowDay.
 */
export function addWorkingDays(start: Date, days: number): Date {
  if (!Number.isInteger(days) || days < 1) {
    throw new RangeError("Количество рабочих дней должно быть целым числом от 1");
  }

  let wallClock = toWallClock(start);

  while (isWeekendWallClock(wallClock)) {
    wallClock += MS_PER_DAY;
  }

  let remaining = days - 1;

  while (remaining > 0) {
    wallClock += MS_PER_DAY;
    if (!isWeekendWallClock(wallClock)) remaining -= 1;
  }

  return fromWallClock(wallClock);
}

/** Конец окна: последняя секунда N-го рабочего дня по Москве. */
export function cycleWindowEnd(
  startsAt: Date,
  workingDays: number = SURVEY_WINDOW_WORKING_DAYS,
): Date {
  return endOfMoscowDay(addWorkingDays(startsAt, workingDays));
}

export interface CycleWindowState {
  status: CycleStatusValue;
  startsAt: Date;
  windowEndsAt: Date;
}

export function isCycleOpen(cycle: CycleWindowState, now: Date = new Date()): boolean {
  if (cycle.status !== "ACTIVE") return false;

  const moment = now.getTime();
  return moment >= cycle.startsAt.getTime() && moment <= cycle.windowEndsAt.getTime();
}

export function isWindowExpired(windowEndsAt: Date, now: Date = new Date()): boolean {
  return now.getTime() > windowEndsAt.getTime();
}

function addCalendarMonths(date: Date, months: number): Date {
  const wallClock = new Date(toWallClock(date));
  const dayOfMonth = wallClock.getUTCDate();

  wallClock.setUTCDate(1);
  wallClock.setUTCMonth(wallClock.getUTCMonth() + months);

  const daysInTargetMonth = new Date(
    Date.UTC(wallClock.getUTCFullYear(), wallClock.getUTCMonth() + 1, 0),
  ).getUTCDate();

  wallClock.setUTCDate(Math.min(dayOfMonth, daysInTargetMonth));

  return fromWallClock(wallClock.getTime());
}

/**
 * Плановый следующий старт по частоте команды.
 * WEEK — 7 дней, BIWEEK — 14 дней, MONTH — календарный месяц с прижатием
 * к последнему дню (31 января → 28/29 февраля).
 */
export function nextCycleStart(lastStart: Date, frequency: SurveyFrequencyValue): Date {
  switch (frequency) {
    case "WEEK":
      return new Date(lastStart.getTime() + 7 * MS_PER_DAY);
    case "BIWEEK":
      return new Date(lastStart.getTime() + 14 * MS_PER_DAY);
    case "MONTH":
      return addCalendarMonths(lastStart, 1);
  }
}
