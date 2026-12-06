import { describe, expect, it } from "vitest";
import { canTakeSurvey, type ConsentSnapshot } from "./rules";

const NOW = new Date("2026-11-29T12:00:00Z");

function consent(overrides: Partial<ConsentSnapshot> = {}): ConsentSnapshot {
  return {
    docVersion: "1.0.0",
    grantedAt: new Date("2026-11-01T09:00:00Z"),
    revokedAt: null,
    ...overrides,
  };
}

describe("canTakeSurvey", () => {
  it("не пускает без согласия", () => {
    expect(canTakeSurvey(null, "1.0.0", NOW)).toEqual({
      allowed: false,
      reason: "MISSING",
    });
  });

  it("пускает с действующим согласием актуальной версии", () => {
    expect(canTakeSurvey(consent(), "1.0.0", NOW)).toEqual({ allowed: true });
  });

  it("не пускает после отзыва", () => {
    expect(
      canTakeSurvey(
        consent({ revokedAt: new Date("2026-11-20T10:00:00Z") }),
        "1.0.0",
        NOW,
      ),
    ).toEqual({ allowed: false, reason: "REVOKED" });
  });

  it("считает отзыв в будущем ещё не вступившим в силу", () => {
    expect(
      canTakeSurvey(
        consent({ revokedAt: new Date("2026-12-01T00:00:00Z") }),
        "1.0.0",
        NOW,
      ),
    ).toEqual({ allowed: true });
  });

  it("требует повторное согласие при смене версии документа", () => {
    expect(canTakeSurvey(consent({ docVersion: "0.9.0" }), "1.0.0", NOW)).toEqual({
      allowed: false,
      reason: "OUTDATED",
    });
  });

  it("не считает согласие действующим до даты выдачи", () => {
    expect(
      canTakeSurvey(
        consent({ grantedAt: new Date("2026-12-05T00:00:00Z") }),
        "1.0.0",
        NOW,
      ),
    ).toEqual({ allowed: false, reason: "MISSING" });
  });

  it("отдаёт приоритет отзыву перед устаревшей версией", () => {
    expect(
      canTakeSurvey(
        consent({
          docVersion: "0.9.0",
          revokedAt: new Date("2026-11-20T10:00:00Z"),
        }),
        "1.0.0",
        NOW,
      ),
    ).toEqual({ allowed: false, reason: "REVOKED" });
  });
});
