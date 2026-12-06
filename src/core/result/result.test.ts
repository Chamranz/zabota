import { describe, expect, it } from "vitest";
import { INTERPRETATION_FALLBACK } from "@/content/result";
import { personalColor } from "@/core/scoring/scoring";
import type { Direction, DirectionScore } from "@/core/scoring/types";
import { buildPersonalResultView, selectAdvice, selectInterpretation } from "./result";
import type {
  HelpContact,
  InterpretationRecord,
  PracticeRecord,
} from "./types";

const DIRECTIONS: Direction[] = ["TASKS", "TEAM", "LEADER"];

function interpretation(
  direction: Direction,
  minScore: number,
  maxScore: number,
  text: string,
): InterpretationRecord {
  return {
    id: `${direction}-${minScore}`,
    direction,
    version: "v1",
    minScore,
    maxScore,
    text,
  };
}

function interpretations(): InterpretationRecord[] {
  return DIRECTIONS.flatMap((direction) => [
    interpretation(direction, 1, 2.49, `${direction} red`),
    interpretation(direction, 2.5, 3.49, `${direction} yellow`),
    interpretation(direction, 3.5, 5, `${direction} green`),
  ]);
}

function practice(
  id: string,
  direction: Direction,
  isActive = true,
): PracticeRecord {
  return {
    id,
    key: id,
    direction,
    title: `Совет ${id}`,
    summary: `Действие ${id}`,
    isActive,
  };
}

function score(
  direction: Direction,
  rawScore: number,
  color: DirectionScore["color"],
  answersCount = 4,
): DirectionScore {
  return {
    direction,
    rawScore,
    normalized: Math.round(((rawScore - 1) / 4) * 1000) / 10,
    color,
    answersCount,
  };
}

const helpContacts: HelpContact[] = [
  {
    name: "Служба 1",
    phone: "112",
    description: "Экстренная помощь",
    sourceUrl: "https://example.org",
    checkedAt: "2026-12-01",
    needsVerification: false,
  },
  {
    name: "Служба 2",
    phone: "8-800-000-00-00",
    description: "Психологическая помощь",
    sourceUrl: "https://example.org",
    checkedAt: "2026-12-01",
    needsVerification: true,
  },
];

function buildView(overrides: {
  scores?: DirectionScore[];
  isLeaderSelf?: boolean;
  rows?: InterpretationRecord[];
  practices?: PracticeRecord[];
}) {
  return buildPersonalResultView({
    scores: overrides.scores ?? [
      score("TASKS", 1, "RED"),
      score("TEAM", 2, "RED"),
      score("LEADER", 3, "YELLOW"),
    ],
    isLeaderSelf: overrides.isLeaderSelf ?? false,
    submittedAt: new Date("2026-12-01T10:00:00Z"),
    cycleStartsAt: new Date("2026-12-01T08:00:00Z"),
    interpretations: overrides.rows ?? interpretations(),
    practices:
      overrides.practices ?? [
        practice("tasks-1", "TASKS"),
        practice("tasks-2", "TASKS"),
        practice("team-1", "TEAM"),
        practice("leader-1", "LEADER"),
      ],
    helpContacts,
  });
}

describe("selectInterpretation", () => {
  it("включает границы 2.49, 2.5, 3.49 и 3.5", () => {
    const rows = interpretations();

    expect(selectInterpretation("TASKS", 2.49, rows)?.text).toBe("TASKS red");
    expect(selectInterpretation("TASKS", 2.5, rows)?.text).toBe("TASKS yellow");
    expect(selectInterpretation("TASKS", 3.49, rows)?.text).toBe("TASKS yellow");
    expect(selectInterpretation("TASKS", 3.5, rows)?.text).toBe("TASKS green");
  });

  it("возвращает null, если подходящей строки нет", () => {
    expect(selectInterpretation("TASKS", 6, interpretations())).toBeNull();
    expect(selectInterpretation("TASKS", 2.5, [])).toBeNull();
  });

  it("не подставляет строку другого направления", () => {
    const rows = [interpretation("TEAM", 2.5, 3.49, "TEAM yellow")];

    expect(selectInterpretation("TASKS", 3, rows)).toBeNull();
  });
});

describe("selectAdvice", () => {
  const practices = [
    practice("tasks-1", "TASKS"),
    practice("tasks-2", "TASKS"),
    practice("team-1", "TEAM"),
    practice("team-2", "TEAM"),
    practice("leader-1", "LEADER"),
    practice("tasks-off", "TASKS", false),
  ];

  it("начинает со слабого направления и не дублирует практики", () => {
    const picked = selectAdvice(practices, ["TEAM", "TASKS", "LEADER"], 3);

    expect(picked.map((item) => item.id)).toEqual(["team-1", "tasks-1", "leader-1"]);
    expect(new Set(picked.map((item) => item.id)).size).toBe(picked.length);
  });

  it("уважает лимит и добирает вторую практику из слабого направления", () => {
    const picked = selectAdvice(practices, ["TASKS", "TEAM"], 3);

    expect(picked.map((item) => item.id)).toEqual(["tasks-1", "team-1", "tasks-2"]);
  });

  it("исключает неактивные практики", () => {
    const picked = selectAdvice([practice("tasks-off", "TASKS", false)], ["TASKS"], 3);

    expect(picked).toEqual([]);
  });

  it("возвращает меньше советов, если библиотека короче лимита", () => {
    const picked = selectAdvice([practice("tasks-1", "TASKS")], ["TASKS"], 3);

    expect(picked).toHaveLength(1);
  });
});

describe("buildPersonalResultView", () => {
  it("считает личный цвет без блока «Я и руководитель» и включает помощь при красном", () => {
    const view = buildView({});

    if (!view) throw new Error("Ожидался результат");

    expect(view.personalColor).toBe("RED");
    expect(view.personalColorLabel).toBe("красная зона");
    expect(view.directions).toHaveLength(3);
    expect(view.directions.map((item) => item.direction)).toEqual([
      "TASKS",
      "TEAM",
      "LEADER",
    ]);
    expect(view.helpRequired).toBe(true);
    expect(view.helpContacts).toHaveLength(2);
  });

  it("не делает личный цвет красным из-за одного красного направления", () => {
    const scores = [
      score("TASKS", 4, "GREEN"),
      score("TEAM", 4, "GREEN"),
      score("LEADER", 1, "RED"),
    ];
    const view = buildView({ scores });

    if (!view) throw new Error("Ожидался результат");

    expect(view.personalColor).toBe("GREEN");
    expect(view.helpRequired).toBe(false);
    expect(view.helpContacts).toEqual([]);
    expect(view.directions.find((item) => item.direction === "LEADER")?.color).toBe(
      "RED",
    );
  });

  it("у руководителя показывает только два направления", () => {
    const scores = [
      score("TASKS", 3, "YELLOW"),
      score("TEAM", 3, "YELLOW"),
      score("LEADER", 1, "RED"),
    ];
    const view = buildView({ scores, isLeaderSelf: true });

    if (!view) throw new Error("Ожидался результат");

    expect(view.directions.map((item) => item.direction)).toEqual(["TASKS", "TEAM"]);
    expect(view.directions.some((item) => item.direction === "LEADER")).toBe(false);
  });

  it("подбирает советы от слабого направления к сильному", () => {
    const view = buildView({});

    if (!view) throw new Error("Ожидался результат");

    expect(view.advice.map((item) => item.direction)).toEqual([
      "TASKS",
      "TEAM",
      "LEADER",
    ]);
  });

  it("не отдаёт лишние поля и персональные данные", () => {
    const view = buildView({});

    if (!view) throw new Error("Ожидался результат");

    expect(Object.keys(view).sort()).toEqual(
      [
        "advice",
        "cycleStartsAt",
        "directions",
        "helpContacts",
        "helpRequired",
        "isLeaderSelf",
        "personalColor",
        "personalColorLabel",
        "personalRawScore",
        "recommendations",
        "submittedAt",
      ].sort(),
    );
    expect(Object.keys(view.directions[0] ?? {}).sort()).toEqual(
      [
        "color",
        "colorLabel",
        "direction",
        "directionLabel",
        "interpretation",
        "normalized",
        "rawScore",
      ].sort(),
    );
    expect(Object.keys(view.advice[0] ?? {}).sort()).toEqual(
      [
        "direction",
        "directionLabel",
        "practiceId",
        "summary",
        "title",
      ].sort(),
    );

    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("membershipId");
    expect(serialized).not.toContain("userId");
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("alias");
    expect(serialized).not.toContain("answers");
  });

  it("возвращает нейтральный текст, если интерпретации нет", () => {
    const view = buildView({ rows: [] });

    if (!view) throw new Error("Ожидался результат");

    expect(view.directions[0]?.interpretation).toBe(INTERPRETATION_FALLBACK);
  });

  it("показывает сохранённые советы LLM с подписью направления и оценкой", () => {
    const view = buildPersonalResultView({
      scores: [score("TASKS", 2, "RED"), score("TEAM", 4, "GREEN")],
      isLeaderSelf: false,
      submittedAt: new Date("2026-12-01T10:00:00Z"),
      cycleStartsAt: new Date("2026-12-01T08:00:00Z"),
      interpretations: interpretations(),
      practices: [practice("tasks-1", "TASKS")],
      recommendations: [
        {
          id: "rec-1",
          direction: "TEAM",
          text: "Договорись о взаимопомощи",
          feedback: "USEFUL",
        },
      ],
      helpContacts,
    });

    if (!view) throw new Error("Ожидался результат");

    expect(view.recommendations).toEqual([
      {
        id: "rec-1",
        direction: "TEAM",
        directionLabel: "Я и команда",
        text: "Договорись о взаимопомощи",
        feedback: "USEFUL",
      },
    ]);
  });

  it("не строит результат без баллов «Я и задачи» и «Я и команда»", () => {
    const view = buildView({ scores: [score("LEADER", 3, "YELLOW")] });

    expect(view).toBeNull();
  });

  it("личный цвет считается только по двум направлениям", () => {
    const scores = [
      score("TASKS", 2, "RED"),
      score("TEAM", 4, "GREEN"),
      score("LEADER", 1, "RED"),
    ];
    const personal = personalColor(scores);

    expect(personal?.rawScore).toBe(3);
    expect(personal?.color).toBe("YELLOW");
    expect(personal?.directions.map((item) => item.direction)).toEqual([
      "TASKS",
      "TEAM",
    ]);
  });
});
