import { describe, expect, it } from "vitest";
import {
  buildSharedMemberProfilesView,
  type SharedMemberProfileInput,
} from "./shared-member-view";
import type { InstrumentAxis } from "./types";

const axes: InstrumentAxis[] = [
  { key: "openness", label: "Открытость опыту" },
  { key: "extraversion", label: "Экстраверсия" },
];

const profile: SharedMemberProfileInput = {
  aliasLabel: "Выдра",
  emoji: "🦦",
  instruments: [
    {
      key: "big-five-ipip",
      title: "Большая пятёрка (IPIP)",
      kind: "BIG_FIVE",
      axes: [
        { axis: "openness", normalized: 80, band: "Высокая", bandText: "Любишь новое." },
        { axis: "extraversion", normalized: 40, band: null, bandText: null },
      ],
    },
  ],
};

describe("buildSharedMemberProfilesView", () => {
  it("подставляет названия осей и сохраняет балл и интерпретацию", () => {
    const view = buildSharedMemberProfilesView({
      profiles: [profile],
      axesByInstrumentKey: new Map([["big-five-ipip", axes]]),
    });

    expect(view).toHaveLength(1);
    const instrument = view[0]?.instruments[0];

    expect(instrument?.key).toBe("big-five-ipip");
    expect(instrument?.axes[0]).toEqual({
      axis: "openness",
      label: "Открытость опыту",
      normalized: 80,
      band: "Высокая",
      bandText: "Любишь новое.",
    });
    expect(instrument?.axes[1]?.label).toBe("Экстраверсия");
  });

  it("не содержит персональных данных — только псевдоним и обезличенные баллы", () => {
    const withExtra = {
      ...profile,
      userId: "user-secret-1",
      email: "secret@example.ru",
      membershipId: "m-secret",
    } as unknown as SharedMemberProfileInput;

    const view = buildSharedMemberProfilesView({
      profiles: [withExtra],
      axesByInstrumentKey: new Map([["big-five-ipip", axes]]),
    });

    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("user-secret-1");
    expect(serialized).not.toContain("secret@example.ru");
    expect(serialized).not.toContain("m-secret");
    expect(serialized).not.toMatch(/userId|email|membershipId/i);
  });

  it("возвращает пустой список при отсутствии открытых профилей", () => {
    expect(buildSharedMemberProfilesView({ profiles: [], axesByInstrumentKey: new Map() })).toEqual(
      [],
    );
  });

  it("не применяет порог — один открытый профиль показывается как есть", () => {
    const view = buildSharedMemberProfilesView({
      profiles: [profile],
      axesByInstrumentKey: new Map([["big-five-ipip", axes]]),
    });

    expect(view).toHaveLength(1);
    expect(view[0]?.aliasLabel).toBe("Выдра");
  });
});
