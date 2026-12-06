import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./repository.ts", import.meta.url), "utf8");

describe("recommendation repository privacy", () => {
  it("не читает псевдонимы, почту и идентификаторы пользователя", () => {
    expect(source).not.toMatch(/alias/i);
    expect(source).not.toMatch(/email/i);
    expect(source).not.toMatch(/userId/);
    expect(source).not.toMatch(/encryptedUserId/);
  });

  it("пишет журнал LLM без идентификаторов", () => {
    expect(source).toContain("llmLog");
    expect(source).toContain("requestHash");
    expect(source).toContain("LLM_LOG_TTL_DAYS");
  });

  it("проверяет владельца рекомендации по membershipId", () => {
    expect(source).toContain("submission: { membershipId: input.membershipId }");
  });

  it("читает анкету для генерации без значений ответов", () => {
    expect(source).toContain("findSubmissionForLlm");
    expect(source).not.toMatch(/value:\s*true/);
  });
});
