import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  CONSENT_IP_PEPPER: z.string().min(16).optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  IDENTITY_ENCRYPTION_KEY: z.string().min(16).optional(),
  IDENTITY_KEY_VERSION: z.string().default("v1"),
  LLM_PROVIDER: z.enum(["fake", "yandex", "gigachat", "qwen"]).default("fake"),
  LLM_BASE_URL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  LLM_MAX_TOKENS: z.coerce.number().int().positive().default(1200),
  /** Для reasoning-моделей: ограничить «размышления», чтобы ответ уложился в лимит. */
  LLM_REASONING_EFFORT: z.string().optional(),
  // Почта: RuSender HTTP API (предпочтительно) или SMTP-релей.
  // RUSENDER_API_KEY — токен с правом email.send; RUSENDER_KEY_ID — id ключа отправки.
  RUSENDER_API_KEY: z.string().optional(),
  RUSENDER_KEY_ID: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().optional(),
  ),
  RUSENDER_BASE_URL: z.string().url().optional(),
  RUSENDER_TIMEOUT_MS: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  // SMTP-релей RuSender: smtp.rusender.ru, порт 465 (TLS/SSL).
  // SMTP_USER/SMTP_PASSWORD — из карточки SMTP-подключения в RuSender.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  // Пустая строка трактуется как «не задано», чтобы дефолт зависел от порта.
  SMTP_SECURE: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
  ),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  // Telegram-бот: токен обязателен только при включённом Telegram-канале.
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  // Имя бота без @ — для deep-link привязки (t.me/<username>?start=<code>).
  TELEGRAM_BOT_USERNAME: z.string().optional(),
  TELEGRAM_API_BASE_URL: z.string().url().optional(),
  TELEGRAM_TIMEOUT_MS: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  // Секрет Telegram-webhook (проверяется в заголовке X-Telegram-Bot-Api-Secret-Token).
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
  // Секрет защищённого cron-эндпоинта GET /api/cron/notifications.
  CRON_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/** Ленивое чтение env: сборка не падает, ошибка понятна при первом использовании. */
export function getEnv(): Env {
  if (cached) return cached;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Некорректное окружение: ${issues}`);
  }

  cached = parsed.data;
  return cached;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}
