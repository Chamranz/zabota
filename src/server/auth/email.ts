import { randomUUID } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { getEnv, isProduction } from "../env";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

/** Маскируем адрес в логах: полный email в логи не пишем. */
export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return "***";
  const visible = local.slice(0, 1);
  return `${visible}***@${domain}`;
}

/**
 * Dev-отправитель: код выводится в консоль сервера.
 * SMTP-канал подключается на этапе уведомлений.
 */
class ConsoleEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<void> {
    console.info(
      `[email] to=${maskEmail(message.to)} subject="${message.subject}"\n${message.text}`,
    );
  }
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
}

/**
 * Реальная отправка через SMTP (RuSender и любой совместимый сервер).
 * RuSender: smtp.rusender.ru, порт 465 (TLS/SSL); логин и пароль — из
 * карточки SMTP-подключения. Сервер ограничивает 10 отправок в секунду
 * и дедуплицирует одинаковые письма в течение минуты.
 */
class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: SmtpConfig) {
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: config.user ? { user: config.user, pass: config.password } : undefined,
    });
    this.from = config.from;
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

export interface MailFromAddress {
  email: string;
  name?: string;
}

/** Разбирает `Имя <email>` или голый адрес из MAIL_FROM. */
export function parseMailFrom(value: string): MailFromAddress {
  const match = value.match(/^\s*(.*?)\s*<\s*([^>]+?)\s*>\s*$/);

  if (match) {
    const name = (match[1] ?? "").replace(/^"|"$/g, "").trim();
    return { email: (match[2] ?? "").trim(), ...(name ? { name } : {}) };
  }

  return { email: value.trim() };
}

interface RuSenderApiConfig {
  apiKey: string;
  baseUrl: string;
  from: MailFromAddress;
  keyId?: number;
  timeoutMs: number;
}

/**
 * Отправка через публичный HTTP API RuSender (`POST /v1/public/emails`).
 * Не зависит от активации SMTP-релея; тело письма — только в объекте `data`.
 * При ошибке бросаем статус и код провайдера без получателя и текста письма,
 * чтобы в логи не попадали персональные данные.
 */
export class RuSenderApiEmailSender implements EmailSender {
  constructor(private readonly config: RuSenderApiConfig) {}

  async send(message: EmailMessage): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(`${this.config.baseUrl}/v1/public/emails`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
        },
        body: JSON.stringify({
          data: {
            from: this.config.from,
            to: { email: message.to },
            subject: message.subject,
            text: message.text,
            ...(this.config.keyId ? { keyId: this.config.keyId } : {}),
          },
        }),
        signal: controller.signal,
      });

      if (response.status === 202) return;

      let code = String(response.status);
      try {
        const body = (await response.json()) as { error?: { code?: string } };
        if (body.error?.code) code = body.error.code;
      } catch {
        // Тело не JSON — оставляем только HTTP-статус.
      }

      throw new Error(`RuSender API ${response.status} ${code}`);
    } finally {
      clearTimeout(timer);
    }
  }
}

let sender: EmailSender | null = null;

/**
 * Отправитель почты из окружения.
 *
 * - при заданном RUSENDER_API_KEY — отправка через HTTP API RuSender;
 * - иначе при заданном SMTP_HOST — реальная отправка через SMTP;
 * - в production без настроенной почты — явная ошибка;
 * - в dev — вывод в консоль сервера.
 */
export function getEmailSender(): EmailSender {
  if (sender) return sender;

  const env = getEnv();

  if (env.RUSENDER_API_KEY) {
    sender = new RuSenderApiEmailSender({
      apiKey: env.RUSENDER_API_KEY,
      baseUrl: env.RUSENDER_BASE_URL ?? "https://api.rusender.ru/api",
      from: parseMailFrom(env.MAIL_FROM ?? "Забота <no-reply@localhost>"),
      keyId: env.RUSENDER_KEY_ID,
      timeoutMs: env.RUSENDER_TIMEOUT_MS ?? 15_000,
    });
    return sender;
  }

  if (env.SMTP_HOST) {
    const port = env.SMTP_PORT ?? 465;
    sender = new SmtpEmailSender({
      host: env.SMTP_HOST,
      port,
      secure: env.SMTP_SECURE ?? port === 465,
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
      from: env.MAIL_FROM ?? "Забота <no-reply@localhost>",
    });
    return sender;
  }

  if (isProduction()) {
    throw new Error(
      "Почта не настроена: задайте RUSENDER_API_KEY или SMTP_HOST, иначе коды входа не доставляются",
    );
  }

  sender = new ConsoleEmailSender();
  return sender;
}
