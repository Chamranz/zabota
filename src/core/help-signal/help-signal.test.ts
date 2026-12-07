import { describe, expect, it } from "vitest";
import { HELP_REASON_LABELS } from "@/content/help-signal";
import { HELP_REASON_KEYS, isHelpReasonKey } from "./types";
import { buildLeaderHelpSignalsView, buildMyHelpSignalView } from "./view";

describe("поводы сигнала", () => {
  it("каждый код повода имеет подпись", () => {
    for (const key of HELP_REASON_KEYS) {
      expect(HELP_REASON_LABELS[key].length).toBeGreaterThan(0);
    }
  });

  it("распознаёт только известные коды", () => {
    expect(isHelpReasonKey("workload")).toBe(true);
    expect(isHelpReasonKey("unknown")).toBe(false);
    expect(isHelpReasonKey(null)).toBe(false);
    expect(isHelpReasonKey(42)).toBe(false);
  });
});

describe("buildMyHelpSignalView", () => {
  it("пустое состояние без сигнала", () => {
    expect(buildMyHelpSignalView(null)).toEqual({
      status: "NONE",
      withName: false,
      displayName: null,
      reason: null,
      reasonLabel: null,
      createdAt: null,
      acknowledgedAt: null,
    });
  });

  it("отдаёт свои данные и подпись повода", () => {
    const view = buildMyHelpSignalView({
      status: "NEW",
      withName: true,
      displayName: "Аня",
      reason: "workload",
      createdAt: new Date("2026-12-07T10:00:00Z"),
      acknowledgedAt: null,
    });

    expect(view.status).toBe("NEW");
    expect(view.displayName).toBe("Аня");
    expect(view.reason).toBe("workload");
    expect(view.reasonLabel).toBe(HELP_REASON_LABELS.workload);
  });

  it("игнорирует неизвестный код повода", () => {
    const view = buildMyHelpSignalView({
      status: "NEW",
      withName: false,
      displayName: null,
      reason: "unknown",
      createdAt: new Date(),
      acknowledgedAt: null,
    });

    expect(view.reason).toBeNull();
    expect(view.reasonLabel).toBeNull();
  });
});

describe("buildLeaderHelpSignalsView", () => {
  it("показывает имя только при withName", () => {
    const views = buildLeaderHelpSignalsView([
      {
        id: "s1",
        aliasLabel: "Выдра",
        withName: false,
        displayName: "Аня",
        reason: "workload",
        status: "NEW",
        createdAt: new Date(),
        acknowledgedAt: null,
      },
      {
        id: "s2",
        aliasLabel: "Тигр",
        withName: true,
        displayName: "Борис",
        reason: "team",
        status: "NEW",
        createdAt: new Date(),
        acknowledgedAt: null,
      },
    ]);

    expect(views[0]?.displayName).toBeNull();
    expect(views[1]?.displayName).toBe("Борис");
    expect(views[0]?.reasonLabel).toBe(HELP_REASON_LABELS.workload);
    expect(views[1]?.aliasLabel).toBe("Тигр");
  });

  it("не протаскивает персональные данные и идентификаторы", () => {
    const views = buildLeaderHelpSignalsView([
      {
        id: "s1",
        aliasLabel: "Выдра",
        withName: true,
        displayName: "Аня",
        reason: "workload",
        status: "ACKNOWLEDGED",
        createdAt: new Date(),
        acknowledgedAt: new Date(),
      },
    ]);

    const serialized = JSON.stringify(views);
    expect(serialized).not.toContain("userId");
    expect(serialized).not.toContain("membershipId");
    expect(serialized).not.toContain("email");
    expect(views[0]?.status).toBe("ACKNOWLEDGED");
  });
});
