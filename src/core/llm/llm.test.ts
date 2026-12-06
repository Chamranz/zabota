import { describe, expect, it } from "vitest";
import type { PracticeRecord } from "@/core/result/types";
import type { Direction } from "@/core/scoring/types";
import { buildFallbackAdvice, buildFallbackLeaderSteps } from "./fallback";
import {
  isForbiddenText,
  sanitizeEmployeeAdvice,
  sanitizeLeaderSteps,
} from "./filter";
import {
  buildEmployeeAdviceRequest,
  buildLeaderStepsRequest,
  sortDirectionsWeakestFirst,
} from "./request";
import { extractJson, parseEmployeeAdvice, parseLeaderSteps } from "./schema";
import {
  EMPLOYEE_ADVICE_MAX,
  LEADER_STEPS_COUNT,
  PROMPT_VERSION,
  type LlmAdvice,
} from "./types";

function practice(id: string, direction: Direction, isActive = true): PracticeRecord {
  return {
    id,
    key: id,
    direction,
    title: `Совет ${id}`,
    summary: `Действие ${id}`,
    isActive,
  };
}

const practices: PracticeRecord[] = [
  practice("tasks-1", "TASKS"),
  practice("tasks-2", "TASKS"),
  practice("team-1", "TEAM"),
  practice("team-2", "TEAM"),
  practice("leader-1", "LEADER"),
  practice("tasks-off", "TASKS", false),
];

describe("prompt version", () => {
  it("текущая версия — v1", () => {
    expect(PROMPT_VERSION).toBe("v1");
  });
});

describe("parseEmployeeAdvice", () => {
  it("принимает валидный ответ из 2–3 советов", () => {
    const raw = JSON.stringify({
      advice: [
        { direction: "TASKS", practiceId: "tasks-1", text: "Разбери приоритеты" },
        { direction: "TEAM", practiceId: "team-1", text: "Договорись о помощи" },
      ],
    });

    expect(parseEmployeeAdvice(raw)).toHaveLength(2);
  });

  it("достаёт JSON из markdown-ограждения", () => {
    const raw =
      '```json\n{"advice":[{"direction":"TASKS","practiceId":"tasks-1","text":"Шаг"},{"direction":"TEAM","practiceId":"team-1","text":"Шаг"}]}\n```';

    expect(parseEmployeeAdvice(raw)).toHaveLength(2);
  });

  it("отклоняет невалидный JSON, меньше 2 и больше 3 советов", () => {
    expect(parseEmployeeAdvice("не json")).toBeNull();
    expect(
      parseEmployeeAdvice(
        JSON.stringify({ advice: [{ direction: "TASKS", practiceId: "x", text: "y" }] }),
      ),
    ).toBeNull();
    expect(
      parseEmployeeAdvice(
        JSON.stringify({
          advice: Array.from({ length: 4 }, () => ({
            direction: "TASKS",
            practiceId: "x",
            text: "y",
          })),
        }),
      ),
    ).toBeNull();
  });

  it("отклоняет неизвестное направление и пустой текст", () => {
    expect(
      parseEmployeeAdvice(
        JSON.stringify({
          advice: [
            { direction: "UNKNOWN", practiceId: "a", text: "y" },
            { direction: "TEAM", practiceId: "b", text: "y" },
          ],
        }),
      ),
    ).toBeNull();
    expect(
      parseEmployeeAdvice(
        JSON.stringify({
          advice: [
            { direction: "TASKS", practiceId: "a", text: "" },
            { direction: "TEAM", practiceId: "b", text: "y" },
          ],
        }),
      ),
    ).toBeNull();
  });
});

describe("parseLeaderSteps", () => {
  it("принимает ровно три шага", () => {
    const raw = JSON.stringify({
      steps: [
        { direction: "TASKS", text: "Шаг 1" },
        { direction: "TEAM", text: "Шаг 2" },
        { direction: "TASKS", text: "Шаг 3" },
      ],
    });

    expect(parseLeaderSteps(raw)).toHaveLength(LEADER_STEPS_COUNT);
  });

  it("отклоняет неверное число шагов", () => {
    expect(
      parseLeaderSteps(
        JSON.stringify({ steps: [{ direction: "TASKS", text: "Шаг" }] }),
      ),
    ).toBeNull();
  });
});

describe("extractJson", () => {
  it("возвращает undefined на пустой строке и мусоре", () => {
    expect(extractJson("")).toBeUndefined();
    expect(extractJson("просто текст без скобок")).toBeUndefined();
  });
});

describe("пост-фильтр запретов", () => {
  it("ловит диагнозы, лекарства, обещания, поиск автора и санкции", () => {
    expect(isForbiddenText("У тебя признаки депрессии")).toBe(true);
    expect(isForbiddenText("Стоит начать принимать антидепрессанты")).toBe(true);
    expect(isForbiddenText("Гарантирую снижение нагрузки")).toBe(true);
    expect(isForbiddenText("Узнай, кто скрывается за псевдонимом")).toBe(true);
    expect(isForbiddenText("Стоит применить санкции к сотруднику")).toBe(true);
    expect(isForbiddenText("Попробуй обсудить объём задач на неделе")).toBe(false);
  });

  it("оставляет только советы из whitelisted практик и без запретов", () => {
    const advice: LlmAdvice[] = [
      { direction: "TASKS", practiceId: "tasks-1", text: "Разбери приоритеты" },
      { direction: "TASKS", practiceId: "unknown", text: "Нет такой практики" },
      { direction: "TEAM", practiceId: "team-1", text: "Назначь лечение" },
      { direction: "TEAM", practiceId: "team-2", text: "Договорись о помощи" },
      { direction: "LEADER", practiceId: "leader-1", text: "Обсуди ожидания" },
    ];

    const clean = sanitizeEmployeeAdvice(advice, ["TASKS", "TEAM", "LEADER"], [
      "tasks-1",
      "team-1",
      "team-2",
      "leader-1",
    ]);

    expect(clean.map((item) => item.practiceId)).toEqual(["tasks-1", "team-2", "leader-1"]);
    expect(clean.length).toBeLessThanOrEqual(EMPLOYEE_ADVICE_MAX);
  });

  it("фильтрует шаги по направлению и запретам", () => {
    const clean = sanitizeLeaderSteps(
      [
        { direction: "TASKS", text: "Проведи встречу по приоритетам" },
        { direction: "TASKS", text: "Накажи виновных" },
        { direction: "LEADER", text: "Уточни ожидания" },
      ],
      ["TASKS", "TEAM"],
    );

    expect(clean).toEqual([{ direction: "TASKS", text: "Проведи встречу по приоритетам" }]);
  });
});

describe("фолбэк из практик", () => {
  it("подбирает 2–3 совета с practiceId, начиная со слабого направления", () => {
    const advice = buildFallbackAdvice(practices, ["TEAM", "TASKS"], 3);

    expect(advice.map((item) => item.practiceId)).toEqual(["team-1", "tasks-1", "team-2"]);
    expect(advice.every((item) => item.practiceId.length > 0)).toBe(true);
  });

  it("подбирает три шага руководителю", () => {
    const steps = buildFallbackLeaderSteps(practices, ["TASKS", "TEAM"], LEADER_STEPS_COUNT);

    expect(steps).toHaveLength(LEADER_STEPS_COUNT);
  });
});

describe("сборка запроса к LLM", () => {
  it("сортирует направления от слабого к сильному", () => {
    const ordered = sortDirectionsWeakestFirst([
      { direction: "TASKS", rawScore: 4, color: "GREEN" },
      { direction: "TEAM", rawScore: 2, color: "RED" },
      { direction: "LEADER", rawScore: 3, color: "YELLOW" },
    ]);

    expect(ordered.map((item) => item.direction)).toEqual(["TEAM", "LEADER", "TASKS"]);
  });

  it("передаёт только whitelisted поля и активные практики", () => {
    const request = buildEmployeeAdviceRequest({
      personalColor: "YELLOW",
      scores: [
        { direction: "TASKS", rawScore: 2, color: "RED" },
        { direction: "TEAM", rawScore: 4, color: "GREEN" },
      ],
      practices,
    });

    expect(request.practiceIds).toEqual(["tasks-1", "tasks-2", "team-1", "team-2"]);
    expect(request.practiceIds).not.toContain("tasks-off");

    const serialized = JSON.stringify(request);
    expect(serialized).not.toContain("membershipId");
    expect(serialized).not.toContain("userId");
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("alias");
    expect(serialized).not.toContain("answer");
  });

  it("в запросе руководителю нет ПДн и есть цвет команды", () => {
    const request = buildLeaderStepsRequest({
      teamColor: "RED",
      weakestDirection: "TEAM",
      scores: [{ direction: "TEAM", rawScore: 1, color: "RED" }],
      practices,
    });

    expect(request.teamColor).toBe("RED");
    expect(request.weakestDirection).toBe("TEAM");
    expect(JSON.stringify(request)).not.toContain("membershipId");
  });
});
