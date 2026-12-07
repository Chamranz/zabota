import { describe, expect, it } from "vitest";
import { NOTIFICATION_TYPES } from "@/core/notifications/types";
import { NOTIFICATION_CONTENT } from "./notifications";

describe("контент уведомлений", () => {
  it("описывает все типы уведомлений", () => {
    for (const type of NOTIFICATION_TYPES) {
      const content = NOTIFICATION_CONTENT[type];
      expect(content.subject.length).toBeGreaterThan(0);
      expect(content.body.length).toBeGreaterThan(0);
      expect(content.actionLabel.length).toBeGreaterThan(0);
      expect(content.link.startsWith("/")).toBe(true);
    }
  });

  it("не содержит баллов, ответов и имён", () => {
    const serialized = JSON.stringify(NOTIFICATION_CONTENT).toLowerCase();

    expect(serialized).not.toContain("балл");
    expect(serialized).not.toContain("ответ");
    expect(serialized).not.toContain("диагноз");
    expect(serialized).not.toContain("псевдоним");
  });
});
