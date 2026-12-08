import { describe, expect, it } from "vitest";
import {
  buildTeamProfileView,
  buildTeamRoleMap,
  type RoleProfileInput,
} from "./leader-view";
import type { InstrumentAxis } from "./types";

const axes: InstrumentAxis[] = [
  { key: "openness", label: "Открытость опыту" },
  { key: "conscientiousness", label: "Добросовестность" },
  { key: "extraversion", label: "Экстраверсия" },
];

function profile(
  aliasLabel: string,
  scores: { axis: string; normalized: number }[],
): RoleProfileInput {
  return { aliasLabel, emoji: null, axes: scores };
}

describe("buildTeamRoleMap", () => {
  it("скрывает карту при меньшем числе открытых профилей, чем порог", () => {
    const view = buildTeamRoleMap({
      profiles: [profile("Выдра", [{ axis: "openness", normalized: 80 }])],
      axes,
      minRespondents: 2,
    });

    expect(view.status).toBe("INSUFFICIENT_DATA");
    if (view.status !== "INSUFFICIENT_DATA") throw new Error("ожидался недостаток данных");
    expect(view.sharedCount).toBe(1);
    expect(view.required).toBe(2);
  });

  it("строит карту при 2+ профилях и считает распределение", () => {
    const view = buildTeamRoleMap({
      profiles: [
        profile("Выдра", [
          { axis: "openness", normalized: 80 },
          { axis: "extraversion", normalized: 40 },
        ]),
        profile("Тигр", [
          { axis: "openness", normalized: 90 },
          { axis: "extraversion", normalized: 30 },
        ]),
        profile("Сова", [
          { axis: "extraversion", normalized: 85 },
          { axis: "openness", normalized: 20 },
        ]),
        profile("Барсук", [
          { axis: "conscientiousness", normalized: 70 },
          { axis: "openness", normalized: 10 },
        ]),
      ],
      axes,
      minRespondents: 2,
    });

    expect(view.status).toBe("OK");
    if (view.status !== "OK") throw new Error("ожидалась карта");

    expect(view.sharedCount).toBe(4);
    expect(view.profiles).toHaveLength(4);
    expect(view.profiles[0]?.topAxisLabel).toBe("Открытость опыту");

    const distribution = new Map(view.distribution.map((item) => [item.axis, item.count]));
    expect(distribution.get("openness")).toBe(2);
    expect(distribution.get("extraversion")).toBe(1);
    expect(distribution.get("conscientiousness")).toBe(1);
  });

  it("при равенстве баллов выбирает ось по порядку каталога", () => {
    const view = buildTeamRoleMap({
      profiles: [
        profile("Выдра", [
          { axis: "extraversion", normalized: 50 },
          { axis: "openness", normalized: 50 },
        ]),
      ],
      axes,
      minRespondents: 1,
    });

    expect(view.status).toBe("OK");
    if (view.status !== "OK") throw new Error("ожидалась карта");
    expect(view.profiles[0]?.topAxisKey).toBe("openness");
  });

  it("не содержит имён — только псевдонимы", () => {
    const view = buildTeamRoleMap({
      profiles: [
        profile("Выдра", [{ axis: "openness", normalized: 80 }]),
        profile("Тигр", [{ axis: "openness", normalized: 80 }]),
        profile("Сова", [{ axis: "openness", normalized: 80 }]),
        profile("Барсук", [{ axis: "openness", normalized: 80 }]),
      ],
      axes,
      minRespondents: 2,
    });

    if (view.status !== "OK") throw new Error("ожидалась карта");

    for (const item of view.profiles) {
      expect(item.aliasLabel).not.toContain("@");
      expect(JSON.stringify(item)).not.toMatch(/email|userId|name/i);
    }
  });
});

describe("buildTeamProfileView", () => {
  it("скрывает профиль команды при меньшем числе открытых профилей, чем порог", () => {
    const view = buildTeamProfileView({
      profiles: [profile("Выдра", [{ axis: "openness", normalized: 80 }])],
      axes,
      minRespondents: 2,
    });

    expect(view.status).toBe("INSUFFICIENT_DATA");
    if (view.status !== "INSUFFICIENT_DATA") throw new Error("ожидался недостаток данных");
    expect(view.sharedCount).toBe(1);
    expect(view.required).toBe(2);
  });

  it("считает средние по осям при 2+ профилях и определяет сильную/слабую ось", () => {
    const view = buildTeamProfileView({
      profiles: [
        profile("Выдра", [
          { axis: "openness", normalized: 80 },
          { axis: "extraversion", normalized: 40 },
        ]),
        profile("Тигр", [
          { axis: "openness", normalized: 60 },
          { axis: "extraversion", normalized: 20 },
        ]),
        profile("Сова", [
          { axis: "openness", normalized: 40 },
          { axis: "extraversion", normalized: 60 },
        ]),
        profile("Барсук", [
          { axis: "openness", normalized: 20 },
          { axis: "extraversion", normalized: 80 },
        ]),
      ],
      axes,
      minRespondents: 2,
    });

    expect(view.status).toBe("OK");
    if (view.status !== "OK") throw new Error("ожидался профиль");

    expect(view.sharedCount).toBe(4);

    const openness = view.axes.find((item) => item.axis === "openness");
    const extraversion = view.axes.find((item) => item.axis === "extraversion");

    expect(openness?.mean).toBe(50);
    expect(extraversion?.mean).toBe(50);
    expect(view.strongest).not.toBeNull();
    expect(view.weakest).not.toBeNull();
  });

  it("не содержит имён — только агрегаты", () => {
    const view = buildTeamProfileView({
      profiles: [
        profile("Выдра", [{ axis: "openness", normalized: 80 }]),
        profile("Тигр", [{ axis: "openness", normalized: 70 }]),
        profile("Сова", [{ axis: "openness", normalized: 60 }]),
        profile("Барсук", [{ axis: "openness", normalized: 50 }]),
      ],
      axes,
      minRespondents: 2,
    });

    if (view.status !== "OK") throw new Error("ожидался профиль");

    expect(JSON.stringify(view)).not.toMatch(/email|userId|aliasLabel/i);
  });
});
