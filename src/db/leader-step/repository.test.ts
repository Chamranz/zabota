import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./repository.ts", import.meta.url), "utf8");

describe("leader step repository privacy", () => {
  it("не читает ПДн и псевдонимы", () => {
    expect(source).not.toMatch(/alias/i);
    expect(source).not.toMatch(/email/i);
    expect(source).not.toMatch(/userId/);
    expect(source).not.toMatch(/encryptedUserId/);
  });

  it("хранит шаги по циклу без привязки к человеку", () => {
    expect(source).toContain("cycleId");
    expect(source).not.toContain("membershipId");
  });
});
