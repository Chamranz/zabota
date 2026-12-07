import type {
  EmployeeAdviceRequest,
  InstrumentAdviceRequest,
  LeaderStepsRequest,
  LlmProvider,
} from "@/core/llm/types";
import type { PromptBundle } from "./prompts";

/** Схема авторизации: `bearer` для OpenAI-совместимых API, `api-key` для YandexGPT. */
export type LlmAuthScheme = "bearer" | "api-key";

export interface HttpChatProviderOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  prompt: PromptBundle;
  authScheme?: LlmAuthScheme;
  temperature?: number;
  maxTokens?: number;
  /** Для reasoning-моделей: например, `minimal`. Если не задано — поле не отправляется. */
  reasoningEffort?: string;
  /** Число попыток на один запрос. Некоторые агрегаторы иногда отдают пустой ответ. */
  maxAttempts?: number;
}

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: unknown } }>;
}

/** Ошибка запроса к LLM с признаком, имеет ли смысл повторять попытку. */
export class LlmRequestError extends Error {
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "LlmRequestError";
    this.retryable = retryable;
  }
}

/**
 * OpenAI-совместимый эндпоинт чата.
 *
 * `baseUrl` может уже содержать `/v1` (например, aitunnel: `https://api.aitunnel.ru/v1/`),
 * либо быть корнем (Yandex: `https://llm.api.cloud.yandex.net`). В обоих случаях
 * получаем корректный путь `/v1/chat/completions`.
 */
export function buildChatCompletionsUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");

  return base.endsWith("/v1")
    ? `${base}/chat/completions`
    : `${base}/v1/chat/completions`;
}

/** Заголовок авторизации по схеме провайдера. */
export function buildAuthorizationHeader(scheme: LlmAuthScheme, apiKey: string): string {
  return scheme === "api-key" ? `Api-Key ${apiKey}` : `Bearer ${apiKey}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Реальный адаптер LLM за интерфейсом LlmProvider.
 *
 * Использует OpenAI-совместимый эндпоинт `/chat/completions`, который
 * поддерживают российские провайдеры и агрегаторы (aitunnel, YandexGPT и др.).
 * Вендор задаётся только через env, домен о нём не знает.
 *
 * В запрос уходят только обезличенные поля из `request`. Ни запрос, ни ответ
 * не логируются: там могут быть только баллы и тексты, но правилу «нет ПДн
 * в логах» следуем строго. Ошибки не содержат тела ответа.
 *
 * Пустой ответ и сетевые сбои повторяются ограниченное число раз: агрегаторы
 * иногда отвечают 200 без текста. Таймаут не повторяется, чтобы не удваивать
 * задержку. Если все попытки исчерпаны — сервис уходит в фолбэк из практик.
 */
export class HttpChatProvider implements LlmProvider {
  readonly name: string;

  constructor(
    private readonly options: HttpChatProviderOptions,
    name = "http",
  ) {
    this.name = name;
  }

  generateEmployeeAdvice(request: EmployeeAdviceRequest): Promise<string> {
    const { prompt } = this.options;
    return this.complete(prompt.system, prompt.buildEmployeeAdviceUserPrompt(request));
  }

  generateLeaderSteps(request: LeaderStepsRequest): Promise<string> {
    const { prompt } = this.options;
    return this.complete(prompt.system, prompt.buildLeaderStepsUserPrompt(request));
  }

  generateInstrumentAdvice(request: InstrumentAdviceRequest): Promise<string> {
    const { prompt } = this.options;
    return this.complete(prompt.system, prompt.buildInstrumentAdviceUserPrompt(request));
  }

  private async complete(system: string, user: string): Promise<string> {
    const attempts = Math.max(1, this.options.maxAttempts ?? 3);
    let lastError: unknown = new LlmRequestError("LLM недоступен", false);

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        return await this.completeOnce(system, user);
      } catch (error) {
        lastError = error;

        if (!this.isRetryable(error) || attempt === attempts) {
          break;
        }

        await delay(250 * attempt);
      }
    }

    throw lastError instanceof Error ? lastError : new Error("LLM недоступен");
  }

  private isRetryable(error: unknown): boolean {
    if (error instanceof LlmRequestError) return error.retryable;

    // Таймаут не повторяем, чтобы не удваивать задержку.
    if (error instanceof Error && error.name === "AbortError") return false;

    // Прочие сетевые ошибки (fetch failed) — повторяем.
    return true;
  }

  private async completeOnce(system: string, user: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs);

    try {
      const response = await fetch(buildChatCompletionsUrl(this.options.baseUrl), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: buildAuthorizationHeader(
            this.options.authScheme ?? "bearer",
            this.options.apiKey,
          ),
        },
        body: JSON.stringify({
          model: this.options.model,
          temperature: this.options.temperature ?? 0.3,
          max_tokens: this.options.maxTokens ?? 1200,
          ...(this.options.reasoningEffort
            ? { reasoning_effort: this.options.reasoningEffort }
            : {}),
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        throw new LlmRequestError(`LLM вернул статус ${response.status}`, retryable);
      }

      const data = (await response.json()) as ChatCompletionResponse;
      const text = data.choices?.[0]?.message?.content;

      if (typeof text !== "string" || text.trim().length === 0) {
        throw new LlmRequestError("LLM вернул пустой ответ", true);
      }

      return text;
    } finally {
      clearTimeout(timer);
    }
  }
}
