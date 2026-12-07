import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("notification repository: без персональных данных", () => {
  const source = readFileSync(new URL("./repository.ts", import.meta.url), "utf8");

  it("не выбирает адрес почты (флаг emailEnabled — не адрес)", () => {
    expect(source).not.toMatch(/\.email\b/);
  });

  it("не подключает учётную запись через include или select", () => {
    expect(source).not.toMatch(/\buser\s*:/);
    expect(source).not.toMatch(/include\s*:\s*\{[^}]*user/i);
  });

  it("не содержит прямых обращений к таблице User", () => {
    expect(source).not.toMatch(/prisma\.user\b/);
  });

  it("не логирует данные", () => {
    expect(source).not.toMatch(/console\.(log|info|error|warn)/);
  });
});

describe("notification recipients: без агрегатов и логирования", () => {
  const source = readFileSync(new URL("./recipients.ts", import.meta.url), "utf8");

  it("не логирует получателей", () => {
    expect(source).not.toMatch(/console\.(log|info|error|warn)/);
  });

  it("не читает значения ответов и баллы", () => {
    expect(source).not.toMatch(/\bvalue\s*:/);
    expect(source).not.toMatch(/score/i);
  });
});
