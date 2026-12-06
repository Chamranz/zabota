import { getEnv } from "../env";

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

let sender: EmailSender | null = null;

export function getEmailSender(): EmailSender {
  if (!sender) {
    const env = getEnv();
    if (env.SMTP_HOST) {
      // TODO(уведомления): SMTP-канал. Пока dev-вывод, чтобы не терять письма молча.
      console.warn("[email] SMTP настроен, но канал ещё не реализован — письмо в консоль");
    }
    sender = new ConsoleEmailSender();
  }
  return sender;
}
