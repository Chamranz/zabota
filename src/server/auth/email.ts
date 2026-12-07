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

let sender: EmailSender | null = null;

/**
 * Отправитель почты из окружения.
 *
 * - при заданном SMTP_HOST — реальная отправка через SMTP;
 * - в production без SMTP — явная ошибка: без почты не доставляются коды входа;
 * - в dev — вывод в консоль сервера.
 */
export function getEmailSender(): EmailSender {
  if (sender) return sender;

  const env = getEnv();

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
      "SMTP_HOST обязателен в production: без настроенной почты коды входа не доставляются",
    );
  }

  sender = new ConsoleEmailSender();
  return sender;
}
