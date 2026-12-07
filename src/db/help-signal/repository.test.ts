import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("help-signal repository: запрет join к учётным записям", () => {
  const source = readFileSync(new URL("./repository.ts", import.meta.url), "utf8");

  it("не выбирает email", () => {
    expect(source).not.toMatch(/email/i);
  });

  it("не подключает учётную запись через include или select", () => {
    expect(source).not.toMatch(/\buser\s*:/);
    expect(source).not.toMatch(/include\s*:\s*\{[^}]*user/i);
  });

  it("не содержит прямых обращений к таблице User", () => {
    expect(source).not.toMatch(/prisma\.user\b/);
  });

  it("не читает значения ответов", () => {
    expect(source).not.toMatch(/\bvalue\s*:/);
  });
});
