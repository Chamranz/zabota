import { describe, expect, it } from "vitest";
import {
  addWorkingDays,
  cycleWindowEnd,
  endOfMoscowDay,
  isCycleOpen,
  isWindowExpired,
  isWorkingDay,
  nextCycleStart,
  startOfMoscowDay,
  SURVEY_WINDOW_WORKING_DAYS,
} from "./window";

/** Московское время в UTC-представлении: UTC+3 без перехода на летнее время. */
function msk(
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
  seconds = 0,
  ms = 0,
): Date {
  return new Date(Date.UTC(year, month - 1, day, hours - 3, minutes, seconds, ms));
}

describe("рабочие дни и окно цикла", () => {
  it("считает рабочими только будни", () => {
    expect(isWorkingDay(msk(2026, 11, 30))).toBe(true);
    expect(isWorkingDay(msk(2026, 12, 4))).toBe(true);
    expect(isWorkingDay(msk(2026, 12, 5))).toBe(false);
    expect(isWorkingDay(msk(2026, 12, 6))).toBe(false);
  });

  it("начинает и заканчивает московские сутки по UTC+3", () => {
    expect(startOfMoscowDay(msk(2026, 11, 30, 15, 42)).toISOString()).toBe(
      "2026-11-29T21:00:00.000Z",
    );
    expect(endOfMoscowDay(msk(2026, 11, 30, 15, 42)).toISOString()).toBe(
      "2026-11-30T20:59:59.999Z",
    );
  });

  it("отсчитывает три рабочих дня от понедельника", () => {
    expect(addWorkingDays(msk(2026, 11, 30, 10), 3).toISOString()).toBe(
      msk(2026, 12, 2, 10).toISOString(),
    );
  });

  it("переносит окно через выходные при старте в пятницу", () => {
    expect(addWorkingDays(msk(2026, 12, 4, 10), 3).toISOString()).toBe(
      msk(2026, 12, 8, 10).toISOString(),
    );
  });

  it("сдвигает старт с субботы и воскресенья на понедельник", () => {
    expect(addWorkingDays(msk(2026, 12, 5, 10), 3).toISOString()).toBe(
      msk(2026, 12, 9, 10).toISOString(),
    );
    expect(addWorkingDays(msk(2026, 12, 6, 10), 3).toISOString()).toBe(
      msk(2026, 12, 9, 10).toISOString(),
    );
  });

  it("закрывает окно в конце третьего рабочего дня по Москве", () => {
    expect(cycleWindowEnd(msk(2026, 11, 30, 10)).toISOString()).toBe(
      "2026-12-02T20:59:59.999Z",
    );
    expect(cycleWindowEnd(msk(2026, 12, 4, 18)).toISOString()).toBe(
      "2026-12-08T20:59:59.999Z",
    );
    expect(SURVEY_WINDOW_WORKING_DAYS).toBe(3);
  });

  it("проверяет границы окна включительно", () => {
    const startsAt = msk(2026, 11, 30, 10);
    const windowEndsAt = cycleWindowEnd(startsAt);
    const cycle = { status: "ACTIVE" as const, startsAt, windowEndsAt };

    expect(isCycleOpen(cycle, startsAt)).toBe(true);
    expect(isCycleOpen(cycle, windowEndsAt)).toBe(true);
    expect(isCycleOpen(cycle, new Date(windowEndsAt.getTime() + 1))).toBe(false);
    expect(isCycleOpen(cycle, new Date(startsAt.getTime() - 1))).toBe(false);
    expect(isCycleOpen({ ...cycle, status: "CLOSED" }, startsAt)).toBe(false);
    expect(isCycleOpen({ ...cycle, status: "DRAFT" }, startsAt)).toBe(false);
  });

  it("отличает истёкшее окно от открытого", () => {
    const windowEndsAt = cycleWindowEnd(msk(2026, 11, 30, 10));

    expect(isWindowExpired(windowEndsAt, windowEndsAt)).toBe(false);
    expect(isWindowExpired(windowEndsAt, new Date(windowEndsAt.getTime() + 1))).toBe(true);
  });

  it("считает следующий старт по частоте", () => {
    const start = msk(2026, 11, 30, 10);

    expect(nextCycleStart(start, "WEEK").toISOString()).toBe(msk(2026, 12, 7, 10).toISOString());
    expect(nextCycleStart(start, "BIWEEK").toISOString()).toBe(
      msk(2026, 12, 14, 10).toISOString(),
    );
    expect(nextCycleStart(start, "MONTH").toISOString()).toBe(
      msk(2026, 12, 30, 10).toISOString(),
    );
  });

  it("прижимает месячный старт к последнему дню месяца", () => {
    expect(nextCycleStart(msk(2026, 1, 31, 10), "MONTH").toISOString()).toBe(
      msk(2026, 2, 28, 10).toISOString(),
    );
    expect(nextCycleStart(msk(2026, 12, 31, 10), "MONTH").toISOString()).toBe(
      msk(2027, 1, 31, 10).toISOString(),
    );
  });

  it("отклоняет некорректное количество дней", () => {
    expect(() => addWorkingDays(msk(2026, 11, 30), 0)).toThrow(RangeError);
    expect(() => addWorkingDays(msk(2026, 11, 30), 1.5)).toThrow(RangeError);
  });
});
