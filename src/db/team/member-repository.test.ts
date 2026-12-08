import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("member-repository: приватность состава сотрудника", () => {
  const source = readFileSync(new URL("./member-repository.ts", import.meta.url), "utf8");

  it("не выбирает email и не подключает пользователя", () => {
    expect(source).not.toMatch(/email/i);
    expect(source).not.toMatch(/\buser\s*:/);
    expect(source).not.toMatch(/prisma\.user\b/);
  });

  it("отдаёт только псевдоним, роль и статус — без диагностики", () => {
    // В проекции состава не должно быть баллов, цветов, светофора и ответов.
    expect(source).not.toMatch(/score|color|traffic|respondent|answer/i);
    expect(source).toMatch(/role:\s*true/);
    expect(source).toMatch(/status:\s*true/);
  });
});
