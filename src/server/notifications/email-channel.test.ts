import { describe, expect, it } from "vitest";
import type { EmailMessage, EmailSender } from "../auth/email";
import type { ChannelRecipient, NotificationMessage } from "./channel";
import { EmailNotificationChannel } from "./email-channel";

const message: NotificationMessage = {
  subject: "Тема",
  text: "Текст сообщения",
  link: "https://app.example.ru/survey",
};

const recipient: ChannelRecipient = { email: "user@example.ru", telegramChatId: null };

describe("EmailNotificationChannel", () => {
  it("передаёт получателя, тему и текст со ссылкой", async () => {
    const sent: EmailMessage[] = [];
    const sender: EmailSender = {
      async send(letter) {
        sent.push(letter);
      },
    };

    await new EmailNotificationChannel(sender).send(recipient, message);

    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe("user@example.ru");
    expect(sent[0]?.subject).toBe("Тема");
    expect(sent[0]?.text).toContain("Текст сообщения");
    expect(sent[0]?.text).toContain("https://app.example.ru/survey");
  });
});
