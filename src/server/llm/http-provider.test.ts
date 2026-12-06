import { afterEach, describe, expect, it, vi } from "vitest";
import type { EmployeeAdviceRequest } from "@/core/llm/types";
import {
  HttpChatProvider,
  buildAuthorizationHeader,
  buildChatCompletionsUrl,
} from "./http-provider";
import { getPromptBundle } from "./prompts";

const request: EmployeeAdviceRequest = {
  personalColor: "YELLOW",
  directions: [{ direction: "TASKS", score: 2.5, color: "YELLOW" }],
  practiceIds: ["tasks-1", "team-1"],
};

function provider(
  authScheme: "bearer" | "api-key" = "bearer",
  maxAttempts = 3,
): HttpChatProvider {
  return new HttpChatProvider(
    {
      baseUrl: "https://api.aitunnel.ru/v1/",
      apiKey: "sk-test-key",
      model: "deepseek-v4-pro-0813",
      timeoutMs: 5000,
      prompt: getPromptBundle(),
      authScheme,
      maxAttempts,
    },
    "qwen",
  );
}

function okResponse(content: string) {
  return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("buildChatCompletionsUrl", () => {
  it("не дублирует /v1, если он уже есть в base url", () => {
    expect(buildChatCompletionsUrl("https://api.aitunnel.ru/v1/")).toBe(
      "https://api.aitunnel.ru/v1/chat/completions",
    );
    expect(buildChatCompletionsUrl("https://api.aitunnel.ru/v1")).toBe(
      "https://api.aitunnel.ru/v1/chat/completions",
    );
  });

  it("добавляет /v1, если base url — корень", () => {
    expect(buildChatCompletionsUrl("https://llm.api.cloud.yandex.net")).toBe(
      "https://llm.api.cloud.yandex.net/v1/chat/completions",
    );
  });
});

describe("buildAuthorizationHeader", () => {
  it("различает Bearer и Api-Key", () => {
    expect(buildAuthorizationHeader("bearer", "k")).toBe("Bearer k");
    expect(buildAuthorizationHeader("api-key", "k")).toBe("Api-Key k");
  });
});

describe("HttpChatProvider", () => {
  it("шлёт OpenAI-совместимый запрос и возвращает текст ответа", async () => {
    const fetchMock = vi.fn(async () => okResponse('{"advice":[]}'));

    vi.stubGlobal("fetch", fetchMock);

    const text = await provider().generateEmployeeAdvice(request);

    expect(text).toBe('{"advice":[]}');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.aitunnel.ru/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test-key");

    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };

    expect(body.model).toBe("deepseek-v4-pro-0813");
    expect(body.messages[0]?.role).toBe("system");
    expect(body.messages[1]?.role).toBe("user");
    expect(body.messages[1]?.content).toContain("tasks-1");
  });

  it("использует Api-Key для схемы yandex", async () => {
    const fetchMock = vi.fn(async () => okResponse("{}"));

    vi.stubGlobal("fetch", fetchMock);

    await provider("api-key").generateEmployeeAdvice(request);

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Api-Key sk-test-key");
  });

  it("повторяет попытку, если провайдер вернул пустой ответ", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okResponse(""))
      .mockResolvedValueOnce(okResponse('{"advice":[]}'));

    vi.stubGlobal("fetch", fetchMock);

    const text = await provider().generateEmployeeAdvice(request);

    expect(text).toBe('{"advice":[]}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("не повторяет клиентскую ошибку 400", async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 400, json: async () => ({}) }));

    vi.stubGlobal("fetch", fetchMock);

    await expect(provider().generateEmployeeAdvice(request)).rejects.toThrow(/400/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("исчерпывает попытки на пустом ответе", async () => {
    const fetchMock = vi.fn(async () => okResponse("   "));

    vi.stubGlobal("fetch", fetchMock);

    await expect(provider("bearer", 2).generateEmployeeAdvice(request)).rejects.toThrow(/пустой/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
