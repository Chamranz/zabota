import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("instrument leader repository: запрет join к User", () => {
  const source = readFileSync(new URL("./leader-repository.ts", import.meta.url), "utf8");

  it("не выбирает email", () => {
    expect(source).not.toMatch(/email/i);
  });

  it("не подключает пользователя через include или select", () => {
    expect(source).not.toMatch(/\buser\s*:/);
    expect(source).not.toMatch(/include\s*:\s*\{[^}]*user/i);
  });

  it("не содержит прямых обращений к таблице User", () => {
    expect(source).not.toMatch(/prisma\.user\b/);
    expect(source).not.toMatch(/db\.user\b/);
  });

  it("читает профили только под псевдонимом", () => {
    expect(source).toMatch(/aliasAssignment/);
    expect(source).toMatch(/alias\s*:/);
  });

  it("per-member вид берёт только сотрудников и только открытые SELF_OR_SHARED-методики", () => {
    // Руководитель исключён из «Открытых профилей» на уровне запроса.
    expect(source).toMatch(/role:\s*"MEMBER"/);
    // Показываем только те, кто сам открыл профиль, и только shareable-методики.
    expect(source).toMatch(/sharedWithLeader:\s*true/);
    expect(source).toMatch(/visibility:\s*"SELF_OR_SHARED"/);
    // Только завершённые попытки.
    expect(source).toMatch(/status:\s*"COMPLETED"/);
  });
});
