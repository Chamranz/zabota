import type { LlmProvider } from "@/core/llm/types";
import type { Env } from "@/server/env";
import { getEnv } from "@/server/env";
import { FakeProvider } from "./fake-provider";
import { HttpChatProvider, type LlmAuthScheme } from "./http-provider";
import { getPromptBundle } from "./prompts";

/** YandexGPT использует заголовок `Api-Key`, остальные OpenAI-совместимые — `Bearer`. */
export function authSchemeFor(provider: Env["LLM_PROVIDER"]): LlmAuthScheme {
  return provider === "yandex" ? "api-key" : "bearer";
}

/**
 * Фабрика провайдера по env.
 *
 * `fake` (по умолчанию) — детерминированный провайдер без сети.
 * `yandex`, `gigachat`, `qwen` — реальный адаптер через OpenAI-совместимый
 * эндпоинт; требует `LLM_BASE_URL`, `LLM_API_KEY` и `LLM_MODEL`.
 * Секреты только в env, в коде и логах их нет.
 */
export function createLlmProvider(env: Env = getEnv()): LlmProvider {
  if (env.LLM_PROVIDER === "fake") {
    return new FakeProvider();
  }

  if (!env.LLM_BASE_URL || !env.LLM_API_KEY || !env.LLM_MODEL) {
    throw new Error(
      "LLM не настроен: задай LLM_BASE_URL, LLM_API_KEY и LLM_MODEL для выбранного провайдера.",
    );
  }

  return new HttpChatProvider(
    {
      baseUrl: env.LLM_BASE_URL,
      apiKey: env.LLM_API_KEY,
      model: env.LLM_MODEL,
      timeoutMs: env.LLM_TIMEOUT_MS,
      maxTokens: env.LLM_MAX_TOKENS,
      reasoningEffort: env.LLM_REASONING_EFFORT,
      authScheme: authSchemeFor(env.LLM_PROVIDER),
      prompt: getPromptBundle(),
    },
    env.LLM_PROVIDER,
  );
}
