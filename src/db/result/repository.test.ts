import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./repository.ts", import.meta.url), "utf8");

describe("result repository privacy", () => {
  it("не читает псевдонимы и персональные данные", () => {
    expect(source).not.toMatch(/alias/i);
    expect(source).not.toMatch(/email/i);
    expect(source).not.toMatch(/userId/);
    expect(source).not.toMatch(/encryptedUserId/);
  });

  it("читает только свою отправленную анкету по membershipId", () => {
    expect(source).toContain("membershipId");
    expect(source).toContain('status: "SUBMITTED"');
    expect(source).toContain("orderBy: { submittedAt: \"desc\" }");
  });

  it("не выбирает значения ответов", () => {
    expect(source).not.toMatch(/value:\s*true/);
  });
});
