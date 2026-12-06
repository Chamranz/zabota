import { describe, expect, it } from "vitest";
import { colorForScore, normalizeToPercent } from "../scoring/scoring";
import type { Direction, DirectionScore } from "../scoring/types";
import { buildHelpSignalView, buildLeaderTeamView, type LeaderMemberInput } from "./leader-view";
import { assertCan, can } from "./policy";
import { ForbiddenError, type Actor } from "./types";

const score = (direction: Direction, rawScore: number): DirectionScore => ({
  direction,
  rawScore,
  normalized: normalizeToPercent(rawScore),
  color: colorForScore(rawScore),
  answersCount: 4,
});

const leader: Actor = {
  userId: "leader-1",
  role: "LEADER",
  teamId: "team-1",
  membershipId: "m-leader",
};

const member: Actor = {
  userId: "member-1",
  role: "MEMBER",
  teamId: "team-1",
  membershipId: "m-member",
};

describe("policy", () => {
  it("руководитель видит светофор своей команды", () => {
    expect(can(leader, "view:team_traffic", { teamId: "team-1" })).toBe(true);
    expect(can(leader, "view:member_colors", { teamId: "team-1" })).toBe(true);
    expect(can(leader, "manage:team", { teamId: "team-1" })).toBe(true);
  });

  it("сотрудник не видит светофор команды", () => {
    expect(can(member, "view:team_traffic", { teamId: "team-1" })).toBe(false);
    expect(can(member, "view:member_colors", { teamId: "team-1" })).toBe(false);
  });

  it("руководитель не действует в чужой команде", () => {
    expect(can(leader, "view:team_traffic", { teamId: "team-2" })).toBe(false);
    expect(can(leader, "view:team_traffic", {})).toBe(false);
  });

  it("сотрудник видит свой результат и может отправить сигнал помощи", () => {
    expect(can(member, "view:own_result", { teamId: "team-1" })).toBe(true);
    expect(can(member, "send:help_signal", { teamId: "team-1" })).toBe(true);
    expect(can(member, "view:help_signals", { teamId: "team-1" })).toBe(false);
  });

  it("assertCan бросает ForbiddenError", () => {
    expect(() => assertCan(member, "manage:team", { teamId: "team-1" })).toThrow(ForbiddenError);
  });
});

describe("buildLeaderTeamView", () => {
  const memberInput = (label: string, raw: number): LeaderMemberInput => ({
    aliasLabel: label,
    scores: [score("TASKS", raw), score("TEAM", raw)],
  });

  it("не показывает цвета при трёх ответивших", () => {
    const view = buildLeaderTeamView([
      memberInput("Выдра", 2),
      memberInput("Тигр", 2),
      memberInput("Зебра", 2),
    ]);

    expect(view).toEqual({
      status: "INSUFFICIENT_DATA",
      respondents: 3,
      required: 4,
      members: [],
    });
  });

  it("показывает псевдонимы и цвета при четырёх ответивших", () => {
    const view = buildLeaderTeamView([
      memberInput("Выдра", 2),
      memberInput("Тигр", 3),
      memberInput("Зебра", 4),
      memberInput("Сова", 5),
    ]);

    expect(view.status).toBe("OK");
    if (view.status === "OK") {
      expect(view.respondents).toBe(4);
      expect(view.members.map((item) => item.aliasLabel)).toEqual([
        "Выдра",
        "Тигр",
        "Зебра",
        "Сова",
      ]);
      expect(view.members[0]?.color).toBe("RED");
      expect(view.members[3]?.color).toBe("GREEN");
    }
  });

  it("не протаскивает персональные данные даже из лишних полей", () => {
    const withExtraFields = {
      ...memberInput("Выдра", 2),
      userId: "user-secret-1",
      email: "secret@example.ru",
      membershipId: "m-secret",
    } as unknown as LeaderMemberInput;

    const view = buildLeaderTeamView([
      withExtraFields,
      memberInput("Тигр", 2),
      memberInput("Зебра", 2),
      memberInput("Сова", 2),
    ]);

    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("user-secret-1");
    expect(serialized).not.toContain("secret@example.ru");
    expect(serialized).not.toContain("m-secret");
    expect(serialized).not.toContain("userId");
    expect(serialized).not.toContain("email");
  });

  it("исключает результат руководителя из числа ответивших", () => {
    const view = buildLeaderTeamView([
      memberInput("Выдра", 2),
      memberInput("Тигр", 2),
      memberInput("Зебра", 2),
      { ...memberInput("Руководитель", 5), isLeaderSelf: true },
    ]);

    expect(view.status).toBe("INSUFFICIENT_DATA");
  });

  it("не учитывает блок «Я и руководитель» в цвете псевдонима", () => {
    const view = buildLeaderTeamView([
      { aliasLabel: "Выдра", scores: [score("TASKS", 2), score("TEAM", 2), score("LEADER", 5)] },
      memberInput("Тигр", 2),
      memberInput("Зебра", 2),
      memberInput("Сова", 2),
    ]);

    if (view.status === "OK") {
      expect(view.members[0]?.color).toBe("RED");
      expect(view.members[0]?.weakestDirection).toBe("TASKS");
    }
  });
});

describe("buildHelpSignalView", () => {
  it("скрывает имя при выборе псевдонима", () => {
    expect(
      buildHelpSignalView({ aliasLabel: "Выдра", withName: false, name: "Анна" }),
    ).toEqual({ aliasLabel: "Выдра", displayName: null });
  });

  it("показывает имя только по выбору сотрудника", () => {
    expect(
      buildHelpSignalView({ aliasLabel: "Выдра", withName: true, name: "Анна" }),
    ).toEqual({ aliasLabel: "Выдра", displayName: "Анна" });
  });
});
