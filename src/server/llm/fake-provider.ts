import type {
  EmployeeAdviceRequest,
  InstrumentAdviceRequest,
  LeaderStepsRequest,
  LlmAdvice,
  LlmInstrumentAdvice,
  LlmLeaderStep,
  LlmProvider,
} from "@/core/llm/types";
import {
  EMPLOYEE_ADVICE_MAX,
  INSTRUMENT_ADVICE_MAX,
  LEADER_STEPS_COUNT,
} from "@/core/llm/types";

/**
 * Режимы FakeProvider для тестов и локальной разработки.
 * - ok — валидный ответ по схеме;
 * - error — сбой сети/провайдера (проверяем фолбэк);
 * - invalid-json — невалидный JSON (проверяем фолбэк);
 * - forbidden — валидный JSON, но с запрещённой формулировкой (проверяем пост-фильтр).
 */
export type FakeMode = "ok" | "error" | "invalid-json" | "forbidden";

function fakeAdvice(request: EmployeeAdviceRequest): LlmAdvice[] {
  const directions = request.directions.map((item) => item.direction);
  const count = Math.min(request.practiceIds.length, EMPLOYEE_ADVICE_MAX);
  const advice: LlmAdvice[] = [];

  for (let index = 0; index < count; index += 1) {
    const direction = directions[index % Math.max(directions.length, 1)] ?? "TASKS";
    const practiceId = request.practiceIds[index];

    if (!practiceId) break;

    advice.push({
      direction,
      practiceId,
      text: `Попробуй на этой неделе небольшой шаг по этому направлению: ${index + 1}.`,
    });
  }

  return advice;
}

function fakeInstrumentAdvice(request: InstrumentAdviceRequest): LlmInstrumentAdvice[] {
  const axes = request.axes.map((item) => item.axis);
  const count = Math.min(request.practiceKeys.length, axes.length, INSTRUMENT_ADVICE_MAX);
  const advice: LlmInstrumentAdvice[] = [];

  for (let index = 0; index < count; index += 1) {
    const axis = axes[index] ?? request.axes[0]?.axis;
    const practiceKey = request.practiceKeys[index];

    if (!axis || !practiceKey) break;

    advice.push({
      axis,
      practiceKey,
      text: `Попробуй применить эту сильную сторону в задаче на этой неделе: шаг ${index + 1}.`,
    });
  }

  return advice;
}

function fakeSteps(request: LeaderStepsRequest): LlmLeaderStep[] {
  const directions = request.directions.map((item) => item.direction);

  return Array.from({ length: LEADER_STEPS_COUNT }, (_, index) => ({
    direction:
      index === 0
        ? request.weakestDirection
        : (directions[index % Math.max(directions.length, 1)] ?? request.weakestDirection),
    text: `Шаг на неделю ${index + 1}: обсуди с командой один рабочий момент и договоритесь о следующем действии.`,
  }));
}

/** Провайдер без сети: детерминированный ответ для тестов и дев-режима. */
export class FakeProvider implements LlmProvider {
  readonly name = "fake";

  constructor(private readonly mode: FakeMode = "ok") {}

  async generateEmployeeAdvice(request: EmployeeAdviceRequest): Promise<string> {
    if (this.mode === "error") {
      throw new Error("FakeProvider: имитация сбоя провайдера");
    }

    if (this.mode === "invalid-json") {
      return "{ advice: это не json ";
    }

    const advice = fakeAdvice(request);
    const first = advice[0];

    if (this.mode === "forbidden" && first) {
      advice[0] = { ...first, text: "Поставим диагноз и назначим лекарства." };
    }

    return JSON.stringify({ advice });
  }

  async generateLeaderSteps(request: LeaderStepsRequest): Promise<string> {
    if (this.mode === "error") {
      throw new Error("FakeProvider: имитация сбоя провайдера");
    }

    if (this.mode === "invalid-json") {
      return "не json";
    }

    return JSON.stringify({ steps: fakeSteps(request) });
  }

  async generateInstrumentAdvice(request: InstrumentAdviceRequest): Promise<string> {
    if (this.mode === "error") {
      throw new Error("FakeProvider: имитация сбоя провайдера");
    }

    if (this.mode === "invalid-json") {
      return "{ advice: это не json ";
    }

    const advice = fakeInstrumentAdvice(request);

    if (this.mode === "forbidden" && advice[0]) {
      advice[0] = { ...advice[0], text: "Поставим диагноз и назначим лекарства." };
    }

    return JSON.stringify({ advice });
  }
}
