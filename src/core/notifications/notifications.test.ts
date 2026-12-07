import { describe, expect, it } from "vitest";
import { buildSafePayload } from "./payload";
import {
  colorChangedDedupeKey,
  helpSignalDedupeKey,
  isReminderDue,
  REMINDER_DELAY_MS,
  selectEnabledChannels,
  shouldNotifyColor,
  surveyNewDedupeKey,
  surveyReminderDedupeKey,
} from "./rules";

const start = new Date("2026-12-07T09:00:00.000Z");
const windowEnd = new Date("2026-12-10T20:59:59.999Z");

function cycle(status: "ACTIVE" | "CLOSED" = "ACTIVE") {
  return { status, startsAt: start, windowEndsAt: windowEnd };
}

describe("isReminderDue", () => {
  it("не срабатывает раньше 2 дней", () => {
    const before = new Date(start.getTime() + REMINDER_DELAY_MS - 1);
    expect(isReminderDue(cycle(), before)).toBe(false);
  });

  it("срабатывает ровно через 2 дня", () => {
    const exactly = new Date(start.getTime() + REMINDER_DELAY_MS);
    expect(isReminderDue(cycle(), exactly)).toBe(true);
  });

  it("не срабатывает после закрытия окна", () => {
    const after = new Date(windowEnd.getTime() + 1);
    expect(isReminderDue(cycle(), after)).toBe(false);
  });

  it("не срабатывает для неактивного цикла", () => {
    const after = new Date(start.getTime() + REMINDER_DELAY_MS + 1000);
    expect(isReminderDue(cycle("CLOSED"), after)).toBe(false);
  });
});

describe("shouldNotifyColor", () => {
  it("жёлтый и красный — да", () => {
    expect(shouldNotifyColor("YELLOW")).toBe(true);
    expect(shouldNotifyColor("RED")).toBe(true);
  });

  it("зелёный и пустое значение — нет", () => {
    expect(shouldNotifyColor("GREEN")).toBe(false);
    expect(shouldNotifyColor(null)).toBe(false);
    expect(shouldNotifyColor(undefined)).toBe(false);
  });
});

describe("ключи дедупликации", () => {
  it("содержат тип и идентификатор", () => {
    expect(surveyNewDedupeKey("c1")).toBe("SURVEY_NEW:c1");
    expect(surveyReminderDedupeKey("c1")).toBe("SURVEY_REMINDER:c1");
    expect(colorChangedDedupeKey("c1")).toBe("COLOR_CHANGED:c1");
    expect(helpSignalDedupeKey("s1")).toBe("HELP_SIGNAL:s1");
  });

  it("напоминание и новый опрос не совпадают для одного цикла", () => {
    expect(surveyNewDedupeKey("c1")).not.toBe(surveyReminderDedupeKey("c1"));
  });
});

describe("selectEnabledChannels", () => {
  it("email включён по умолчанию", () => {
    expect(
      selectEnabledChannels({ emailEnabled: true, telegramEnabled: false, telegramChatId: null }),
    ).toEqual(["EMAIL"]);
  });

  it("telegram без chatId не отправляется", () => {
    expect(
      selectEnabledChannels({ emailEnabled: false, telegramEnabled: true, telegramChatId: null }),
    ).toEqual([]);
  });

  it("оба канала при включённых настройках и chatId", () => {
    expect(
      selectEnabledChannels({
        emailEnabled: true,
        telegramEnabled: true,
        telegramChatId: "123",
      }),
    ).toEqual(["EMAIL", "TELEGRAM"]);
  });
});

describe("buildSafePayload", () => {
  it("содержит только whitelisted поля", () => {
    const payload = buildSafePayload("SURVEY_NEW:c1", "/survey", { cycleId: "c1" });

    expect(Object.keys(payload).sort()).toEqual(["cycleId", "dedupeKey", "link"]);
    expect(payload).toEqual({ dedupeKey: "SURVEY_NEW:c1", link: "/survey", cycleId: "c1" });
  });

  it("не добавляет пустые поля", () => {
    const payload = buildSafePayload("HELP_SIGNAL:s1", "/leader", {});

    expect(Object.keys(payload).sort()).toEqual(["dedupeKey", "link"]);
  });

  it("переносит цвет для смены цвета", () => {
    const payload = buildSafePayload("COLOR_CHANGED:c1", "/leader", { cycleId: "c1", color: "RED" });

    expect(payload.color).toBe("RED");
  });

  it("в payload нет персональных данных", () => {
    const payload = buildSafePayload("SURVEY_NEW:c1", "/survey", { cycleId: "c1" });
    const serialized = JSON.stringify(payload);

    expect(serialized).not.toContain("@");
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("userId");
    expect(serialized).not.toContain("name");
  });
});
