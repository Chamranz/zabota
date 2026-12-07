import type { EmailSender } from "../auth/email";
import type { ChannelRecipient, NotificationChannel, NotificationMessage } from "./channel";

/**
 * Email-канал уведомлений поверх существующего [`getEmailSender`](../auth/email.ts).
 * Текст письма — короткое сообщение плюс абсолютная ссылка; баллы и ответы
 * в письмо не попадают.
 */
export class EmailNotificationChannel implements NotificationChannel {
  readonly kind = "EMAIL" as const;

  constructor(private readonly sender: EmailSender) {}

  async send(recipient: ChannelRecipient, message: NotificationMessage): Promise<void> {
    await this.sender.send({
      to: recipient.email,
      subject: message.subject,
      text: `${message.text}\n\n${message.link}`,
    });
  }
}
