import { describe, expect, it } from "vitest";
import type { LeaderMemberInput, LeaderStepInput } from "@/core/access/leader-view";
import type { Direction, DirectionScore } from "@/core/scoring/types";
import { buildLeaderDashboardView, buildLeaderRatingView } from "./view";
import type { BuildLeaderDashboardInput } from "./view";

function score(direction: Direction, rawScore: number): DirectionScore {
  return { direction, rawScore, normalized: 0, color: "YELLOW", answersCount: 1 };
}

function member(
  aliasLabel: string,
  raw: number,
  isLeaderSelf = false,
): LeaderMemberInput {
  return {
    aliasLabel,
    emoji: null,
    isLeaderSelf,
    scores: [score("TASKS", raw), score("TEAM", raw), score("LEADER", raw)],
  };
}

const step: LeaderStepInput = {
  id: "step-1",
  direction: "TASKS",
  sortOrder: 1,
  text: "Шаг один",
  doneAt: null,
  feedback: null,
};

function baseInput(overrides: Partial<BuildLeaderDashboardInput> = {}): BuildLeaderDashboardInput {
  return {
    cycleId: "cycle-1",
    cycleStatus: "ACTIVE",
    windowEndsAt: new Date("2026-12-10T18:00:00Z"),
    members: [],
    leaderRating: null,
    steps: [step],
    ...overrides,
  };
}

describe("buildLeaderRatingView", () => {
  it("отдаёт только среднее и число ответивших при 4+", () => {
    expect(buildLeaderRatingView({ avgScore: 4.2, answersCount: 4 })).toEqual({
      status: "OK",
      avgScore: 4.2,
      answersCount: 4,
    });
  });

  it("округляет среднее до двух знаков", () => {
    const view = buildLeaderRatingView({ avgScore: 3.3333, answersCount: 5 });

    expect(view).toEqual({ status: "OK", avgScore: 3.33, answersCount: 5 });
  });

  it("при одном ответе не показывает среднее", () => {
    expect(buildLeaderRatingView({ avgScore: 4, answersCount: 1 })).toEqual({
      status: "INSUFFICIENT_DATA",
      required: 2,
    });
    expect(buildLeaderRatingView(null)).toEqual({
      status: "INSUFFICIENT_DATA",
      required: 2,
    });
  });
});

describe("buildLeaderDashboardView", () => {
  it("при одном ответившем не показывает цвет команды и alias-цвета", () => {
    const view = buildLeaderDashboardView(baseInput({ members: [member("a", 4)] }));

    expect(view.traffic).toEqual({
      status: "INSUFFICIENT_DATA",
      respondents: 1,
      required: 2,
    });
  });

  it("при двух ответивших показывает цвет команды и alias-цвета", () => {
    const view = buildLeaderDashboardView(
      baseInput({
        members: [member("a", 4), member("b", 4)],
        leaderRating: { avgScore: 4.1, answersCount: 4 },
      }),
    );

    expect(view.traffic.status).toBe("OK");

    if (view.traffic.status !== "OK") throw new Error("ожидался OK");

    expect(view.traffic.respondents).toBe(2);
    expect(view.traffic.teamColor).toBe("GREEN");
    expect(view.traffic.members).toHaveLength(2);
    expect(view.leaderRating).toEqual({ status: "OK", avgScore: 4.1, answersCount: 4 });
  });

  it("не включает результат руководителя в цвет команды и число ответивших", () => {
    const view = buildLeaderDashboardView(
      baseInput({
        members: [
          member("a", 4),
          member("b", 4),
          member("c", 4),
          member("d", 4),
          member("leader", 1, true),
        ],
      }),
    );

    expect(view.traffic.status).toBe("OK");

    if (view.traffic.status !== "OK") throw new Error("ожидался OK");

    expect(view.traffic.respondents).toBe(4);
    expect(view.traffic.teamColor).toBe("GREEN");
    expect(view.traffic.members.map((item) => item.aliasLabel)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });

  it("руководитель + один сотрудник: светофор INSUFFICIENT_DATA, ответивших 1", () => {
    const view = buildLeaderDashboardView(
      baseInput({ members: [member("a", 4), member("leader", 1, true)] }),
    );

    expect(view.traffic).toEqual({
      status: "INSUFFICIENT_DATA",
      respondents: 1,
      required: 2,
    });
  });

  it("считает слабое направление по баллам команды", () => {
    const members = [
      { ...member("a", 2), scores: [score("TASKS", 2), score("TEAM", 4), score("LEADER", 4)] },
      { ...member("b", 2), scores: [score("TASKS", 2), score("TEAM", 4), score("LEADER", 4)] },
      { ...member("c", 2), scores: [score("TASKS", 2), score("TEAM", 4), score("LEADER", 4)] },
      { ...member("d", 2), scores: [score("TASKS", 2), score("TEAM", 4), score("LEADER", 4)] },
    ];

    const view = buildLeaderDashboardView(baseInput({ members }));

    if (view.traffic.status !== "OK") throw new Error("ожидался OK");

    expect(view.traffic.weakestDirection).toBe("TASKS");
    expect(view.traffic.teamColor).toBe("YELLOW");
  });

  it("своё состояние считает без блока «Я и руководитель»", () => {
    const leader: LeaderMemberInput = {
      aliasLabel: "leader",
      emoji: null,
      isLeaderSelf: true,
      scores: [score("TASKS", 1), score("TEAM", 5), score("LEADER", 1)],
    };

    const view = buildLeaderDashboardView(
      baseInput({
        members: [member("a", 4), member("b", 4), member("c", 4), member("d", 4), leader],
      }),
    );

    // TASKS + TEAM = (1 + 5) / 2 = 3 → жёлтая зона; LEADER не влияет.
    expect(view.ownState).toEqual({ color: "YELLOW", weakestDirection: "TASKS" });
  });

  it("без анкеты руководителя своё состояние пустое", () => {
    const view = buildLeaderDashboardView(
      baseInput({ members: [member("a", 4), member("b", 4), member("c", 4), member("d", 4)] }),
    );

    expect(view.ownState).toBeNull();
  });
});
